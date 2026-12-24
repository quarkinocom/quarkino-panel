/**
 * What this build actually ships to a browser, measured rather than estimated.
 *
 * `performance-budget` states ceilings the toolchain could not check: **Next 16
 * with Turbopack prints no per-route First Load JS**, and its build manifest
 * carries no chunk attribution either. So the skill's numbers came from
 * gzipping `.next/static/chunks/*.js` by hand, with a caveat telling readers
 * not to claim a route-level figure. A budget nobody can check is not a budget.
 *
 * Per-route attribution turns out to be achievable, just not from a manifest:
 * **serve the build and read the HTML.** Every route's document names the
 * chunks the browser will fetch before it can paint, which is First Load JS by
 * definition — and unlike a manifest it cannot drift from what is served,
 * because it *is* what is served.
 *
 * Usage:
 *   node scripts/bundle-report.mjs              # measure and print
 *   node scripts/bundle-report.mjs --check      # fail if the budget is exceeded
 *   node scripts/bundle-report.mjs --update     # rewrite the committed baseline
 */
import { spawn } from "node:child_process";
import { readFileSync, readdirSync, writeFileSync, existsSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { join } from "node:path";

import {
  CHUNK_CEILING_KB,
  ROUTE_CEILING_KB,
  ROUTE_TARGET_KB,
  notices,
  problems,
  spend,
} from "./bundle-budget.mjs";

const CHUNK_DIR = ".next/static/chunks";
const BASELINE = "performance-baseline.json";
const REQUESTED_PORT = Number(process.env.BUNDLE_REPORT_PORT ?? 4399);

/**
 * A port this process has proved is free, by binding it.
 *
 * The old code took a port number on faith, spawned a server on it, and then
 * *probed* it with a fetch. When something else was already listening — five
 * worktrees run in parallel in this repo, and one held :4399 for hours — the
 * spawn lost the bind, the probe succeeded against the stranger, and the report
 * measured **a different checkout** and said nothing.
 *
 * That is not hypothetical. The committed per-route figures were `/` at 143.3 KB
 * where the truth was 377.5 KB, wrong by 234 KB, through three merge requests
 * and two people's summaries. The totals were right the whole time, which is the
 * tell: they are gzipped off disk and cannot be hijacked; the route figures are
 * scraped from a served page and can.
 *
 * So: bind first, and if the requested port is taken, take the next free one
 * rather than measuring somebody else's answer.
 */
async function claimPort(from) {
  const { createServer } = await import("node:net");
  for (let port = from; port < from + 40; port += 1) {
    const free = await new Promise((resolve) => {
      const probe = createServer();
      probe.once("error", () => resolve(false));
      probe.once("listening", () => probe.close(() => resolve(true)));
      probe.listen(port, "127.0.0.1");
    });
    if (free) {
      if (port !== from) {
        console.log(`  :${from} was taken — measuring on :${port} instead.\n`);
      }
      return port;
    }
  }
  throw new Error(`No free port in :${from}..${from + 39}.`);
}

let PORT = REQUESTED_PORT;
const POLYFILLS = polyfills();

/**
 * Routes whose document is weighed in each locale: what a page carries besides
 * its scripts — the messages above all, which ride in the HTML and in every
 * RSC answer. Reported, not budgeted.
 */
const DOCUMENT_ROUTES = ["/signin", "/", "/engagement/cases/documents", "/commerce/orders"];

const args = process.argv.slice(2);
const check = args.includes("--check");
const update = args.includes("--update");

/* ---- Budgets, from performance-budget --------------------------------- */

// The rules themselves are in `bundle-budget.mjs`, where a test can hold them
// without a build or a server.
const kb = (bytes) => bytes / 1024;
const fmt = (bytes) => `${kb(bytes).toFixed(1)} KB`;
const sign = (n) => (n > 0 ? `+${n.toFixed(1)}` : n.toFixed(1));

/* ---- Measure ----------------------------------------------------------- */

/**
 * The `noModule` polyfills, which every document names and no browser this
 * panel supports fetches: a module-capable browser skips a `nomodule` script.
 * Counted, they added the same few KB to every route's First Load JS.
 */
function polyfills() {
  try {
    const manifest = JSON.parse(readFileSync(".next/build-manifest.json", "utf8"));
    return new Set((manifest.polyfillFiles ?? []).map((file) => file.split("/").pop()));
  } catch {
    return new Set();
  }
}

function chunkSizes() {
  const sizes = new Map();
  for (const file of readdirSync(CHUNK_DIR)) {
    if (!file.endsWith(".js")) continue;
    sizes.set(file, gzipSync(readFileSync(join(CHUNK_DIR, file))).length);
  }
  return sizes;
}

/**
 * Which chunks a route's own HTML asks for.
 *
 * Chunk file names are content-hashed and change on every meaningful edit, so
 * the *names* are useless as a baseline — only the total is comparable. That
 * is why the baseline records numbers and not a file list.
 */
async function routeChunks(route, sizes, cookie) {
  const response = await fetch(`http://localhost:${PORT}${route}`, {
    // `document`, because the route guard records a return-to only for a real
    // navigation — and a report that looked like a prefetch would leave a
    // cookie behind on every route it measured.
    headers: { "sec-fetch-dest": "document", ...(cookie ? { cookie } : {}) },
    redirect: "manual",
  });
  const html = await response.text();
  const referenced = new Set(
    [...html.matchAll(/static\/chunks\/([A-Za-z0-9_.-]+\.js)/g)].map((m) => m[1]),
  );
  // Left out only where this document's own tag says `nomodule`, so the
  // figure rests on what is served rather than on the manifest's word.
  for (const tag of html.matchAll(/<script\b[^>]*>/gi)) {
    const file = /static\/chunks\/([A-Za-z0-9_.-]+\.js)/.exec(tag[0])?.[1];
    if (file && POLYFILLS.has(file) && /\bnomodule\b/i.test(tag[0])) referenced.delete(file);
  }
  let total = 0;
  for (const file of referenced) total += sizes.get(file) ?? 0;
  return {
    total,
    count: referenced.size,
    status: response.status,
    referenced,
    documentBytes: gzipSync(html).length,
  };
}

/**
 * Routes worth reporting: real pages.
 *
 * No API handlers, no dynamic segments, and no image routes — `/icon.png` is
 * not a document and measuring it produces a very confident 0.0 KB.
 */
function routes() {
  const manifest = JSON.parse(readFileSync(".next/app-path-routes-manifest.json", "utf8"));
  return [...new Set(Object.values(manifest))]
    .filter(
      (route) =>
        !route.startsWith("/api/") &&
        !route.includes("[") &&
        !/\.(png|ico|svg|xml|txt)$/.test(route),
    )
    .sort();
}

/**
 * A session, because most of this panel is behind one.
 *
 * Without it every protected route redirects to `/signin` and the report reads
 * the sign-in page's HTML fourteen times — fourteen identical numbers, none of
 * them the route they are labelled with. The first version did exactly that
 * and looked entirely plausible.
 */
async function signIn() {
  const response = await fetch(`http://localhost:${PORT}/api/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: "operator@example.test", password: "fixture" }),
  });
  const cookies = response.headers.getSetCookie?.() ?? [];
  return cookies.map((line) => line.split(";")[0]).join("; ");
}

async function withServer(run) {
  // Claimed before the server is spawned, so the measurement can only ever be
  // of the tree this script just built.
  PORT = await claimPort(REQUESTED_PORT);

  const server = spawn("node", ["node_modules/next/dist/bin/next", "start", "-p", String(PORT)], {
    // Fixtures, so the report never depends on a backend being reachable —
    // and `API_BACKEND` set, because without it the route guard lets
    // everything through and every page would be measured signed out.
    env: {
      ...process.env,
      API_FIXTURES: "1",
      API_BACKEND: "quarkino",
      API_BASE_URL: "http://fixtures.invalid",
    },
    stdio: "ignore",
  });

  try {
    let ready = false;
    for (let attempt = 0; attempt < 60 && !ready; attempt += 1) {
      try {
        await fetch(`http://localhost:${PORT}/signin`);
        ready = true;
      } catch {
        await new Promise((resolve) => setTimeout(resolve, 250));
      }
    }
    // Loudly, rather than falling through to a connection error fifteen frames
    // deep. The usual cause is a stale server on the port, or a build that is
    // not there — and neither reads as either from an ECONNREFUSED.
    if (!ready) {
      throw new Error(
        `No server on :${PORT} after 15s. Run \`npm run build\` first — the port was free ` +
          `when this process claimed it, so a server that never answers is a build that is ` +
          `not there.`,
      );
    }
    return await run();
  } finally {
    server.kill();
  }
}

async function measure() {
  const sizes = chunkSizes();
  const total = [...sizes.values()].reduce((sum, size) => sum + size, 0);
  const perRoute = {};
  /** Which routes' initial HTML names each chunk — none, for a dynamic() one. */
  const loadedBy = new Map();
  await withServer(async () => {
    const cookie = await signIn();
    for (const route of routes()) {
      let measured = await routeChunks(route, sizes, cookie);
      /**
       * Signed in, `/signin` redirects — so it measured as a 307 with no HTML
       * and a very tidy 0.0 KB. Whichever session a route is *reachable* in is
       * the one it should be measured in, and for the auth pages that is
       * signed out, which is also who actually loads them.
       */
      if (measured.status >= 300 && measured.status < 400) {
        measured = await routeChunks(route, sizes, undefined);
      }
      perRoute[route] = measured.total;
      for (const file of measured.referenced) {
        loadedBy.set(file, [...(loadedBy.get(file) ?? []), route]);
      }
    }
  });

  /** The document itself, gzipped, in English and in Persian. */
  const documents = {};
  await withServer(async () => {
    const cookie = await signIn();
    for (const locale of ["en", "fa"]) {
      for (const route of DOCUMENT_ROUTES) {
        let measured = await routeChunks(route, sizes, `${cookie}; locale=${locale}`);
        if (measured.status >= 300 && measured.status < 400) {
          measured = await routeChunks(route, sizes, `locale=${locale}`);
        }
        documents[`${locale} ${route}`] = measured.documentBytes;
      }
    }
  });

  // The five largest, and every chunk past the ceiling however many there are,
  // each with the routes that load it at first paint — which is what the
  // chunk ceiling judges.
  const ranked = [...sizes.entries()].sort((a, b) => b[1] - a[1]);
  const over = ranked.filter(([, size]) => kb(size) > CHUNK_CEILING_KB).length;
  const largest = ranked
    .slice(0, Math.max(5, over))
    .map(([file, size]) => ({ file, bytes: size, routes: loadedBy.get(file) ?? [] }));

  const polyfillBytes = [...POLYFILLS].reduce((sum, file) => sum + (sizes.get(file) ?? 0), 0);
  return {
    totalBytes: total,
    chunkCount: sizes.size,
    polyfillBytes,
    largest,
    routes: perRoute,
    documents,
  };
}

/* ---- Report ------------------------------------------------------------ */

function readBaseline() {
  if (!existsSync(BASELINE)) return null;
  return JSON.parse(readFileSync(BASELINE, "utf8"));
}

function report(now, before) {
  const lines = [];
  const delta = before ? kb(now.totalBytes - before.totalBytes) : 0;

  lines.push("");
  const firstLoads = Object.entries(now.routes).filter(([, bytes]) => bytes > 0);
  const lightest = firstLoads.reduce((a, b) => (b[1] < a[1] ? b : a), firstLoads[0] ?? ["", 0]);
  const heaviest = firstLoads.reduce((a, b) => (b[1] > a[1] ? b : a), firstLoads[0] ?? ["", 0]);
  lines.push(
    `  First Load JS           ${fmt(lightest[1])} (${lightest[0]}) to ${fmt(heaviest[1])} ` +
      `(${heaviest[0]}); / at ${fmt(now.routes["/"] ?? 0)}`,
  );
  lines.push(
    `  Route ceiling           ${ROUTE_CEILING_KB} KB, coming down towards ${ROUTE_TARGET_KB} KB`,
  );
  lines.push(
    `  Client JS, all chunks   ${fmt(now.totalBytes)} gzipped, ${now.chunkCount} files ` +
      `(reported, not budgeted: nobody loads all of it)`,
  );
  if (before) lines.push(`  Against the baseline    ${sign(delta)} KB`);
  lines.push("");
  lines.push("  Largest chunks");
  for (const chunk of now.largest) {
    const over =
      kb(chunk.bytes) <= CHUNK_CEILING_KB
        ? ""
        : chunk.routes?.length
          ? `  ← over the ${CHUNK_CEILING_KB} KB ceiling, in the first load of ${chunk.routes.length} route(s)`
          : `  ← over the ${CHUNK_CEILING_KB} KB ceiling, loaded on demand`;
    lines.push(`    ${fmt(chunk.bytes).padStart(9)}  ${chunk.file}${over}`);
  }

  lines.push("");
  lines.push(
    `  noModule polyfills      ${fmt(now.polyfillBytes ?? 0)}, named by every document, ` +
      `fetched by no supported browser, and left out of First Load JS`,
  );
  if (now.documents) {
    lines.push("");
    lines.push("  Documents (HTML, gzipped), per locale");
    for (const [key, bytes] of Object.entries(now.documents)) {
      const was = before?.documents?.[key];
      const change = was === undefined ? "" : `  (${sign(kb(bytes - was))} KB)`;
      lines.push(`    ${fmt(bytes).padStart(9)}  ${key}${change}`);
    }
  }

  lines.push("");
  lines.push("  First Load JS, per route");
  const names = Object.keys(now.routes).sort();
  for (const route of names) {
    const bytes = now.routes[route];
    const was = before?.routes?.[route];
    const change = was === undefined ? "" : `  (${sign(kb(bytes - was))} KB)`;
    lines.push(`    ${fmt(bytes).padStart(9)}  ${route}${change}`);
  }

  if (before) {
    const gone = names.length
      ? Object.keys(before.routes ?? {}).filter((r) => !(r in now.routes))
      : [];
    for (const route of gone) lines.push(`    ${"—".padStart(9)}  ${route}  (route removed)`);
  }

  lines.push("");
  return lines.join("\n");
}

/* ---- Run --------------------------------------------------------------- */

const now = await measure();
const before = readBaseline();

process.stdout.write(report(now, before));

if (update) {
  // Written through prettier, because `verify` checks this file's format and
  // JSON.stringify spreads every `routes` array over several lines.
  const { format, resolveConfig } = await import("prettier");
  const json = JSON.stringify({ ...now, overrides: spend(before?.overrides ?? []) });
  const options = (await resolveConfig(BASELINE)) ?? {};
  writeFileSync(BASELINE, await format(json, { ...options, filepath: BASELINE }));
  process.stdout.write(`  Baseline written to ${BASELINE}.\n\n`);
  process.exit(0);
}

if (check) {
  const drift = notices(now, before);
  if (drift.length > 0) {
    process.stdout.write(`  Note:\n${drift.map((p) => `    - ${p}`).join("\n")}\n\n`);
  }
  const found = problems(now, before, BASELINE);
  if (found.length > 0) {
    process.stdout.write(`  Budget:\n${found.map((p) => `    - ${p}`).join("\n")}\n\n`);
    process.exit(1);
  }
  process.stdout.write("  Within budget.\n\n");
}
