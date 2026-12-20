import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

/**
 * Every route this application serves, read off the router rather than typed.
 *
 * Thirteen accessibility violations sat on `/profile` through every green
 * pipeline this repository has run, because `e2e/a11y.spec.ts` swept the
 * catalogue and had never opened the page. A hand-written list of routes would
 * have closed that hole exactly once — the next `page.tsx` is one nobody
 * remembers to add, which is the same failure a year later.
 *
 * So the list comes from the file system, and the session each route needs
 * comes from `src/proxy.ts` — the file that actually decides it. Neither is a
 * second copy of something, which is the property `state-union-parity.test.ts`
 * spends a whole test on: two lists kept in step by hand are two lists that
 * will disagree.
 *
 * **Every extractor here throws rather than returning an empty list.** A sweep
 * that finds no routes reports nothing and passes, which is the defect this
 * module exists to prevent wearing the costume of a fix.
 */

/** A route the router serves, and what the sweep needs to reach it. */
export interface AppRoute {
  /** Repo-relative path of the file that declares it. */
  file: string;
  /**
   * The URL, or `null` where the file's name does not give one.
   *
   * Two shapes produce `null`, and both are real: a dynamic segment
   * (`/catalog/[name]`) has no address until somebody chooses a value, and
   * `not-found.tsx` is reached by every address that matches nothing.
   */
  path: string | null;
  /**
   * An address that reaches this route even though it does not have one.
   *
   * Only `not-found.tsx` has it, and measured rather than assumed before it was
   * added: requesting `/this-matches-nothing` answers **404**, leaves the
   * pathname alone — so the sweep's own "redirected, the session is wrong"
   * assertion still holds — and renders that file. The alternative was a real
   * route to stand in for it, and there *was* one: `/error-404`, a specimen
   * listed in the showcase navigation, in `PUBLIC`, shipped by every fork, and
   * a byte-for-byte copy of `not-found.tsx` that stopped being one the moment
   * half of it was fixed. An earlier issue deleted it.
   *
   * A probe is not a route. It is deliberately not `path`: the guard rule in
   * `tests/gates/app-routes.test.ts` requires every *addressed* route to be
   * named by `PROTECTED` or `PUBLIC`, and a synthetic address is named by
   * neither on purpose.
   */
  probe?: string;
  /** Whether the sweep must hold a session to reach it. */
  session: "in" | "out";
}

/**
 * The address the sweep uses for a route that has none.
 *
 * Under the guard as it stands an unlisted path is public, which is what this
 * needs — the page is what an unauthenticated visitor gets for a bad URL as
 * much as anyone else. `sessionFor` decides it rather than this constant, so a
 * change to the default carries the probe with it.
 */
const NOT_FOUND_PROBE = "/this-address-matches-no-route";

/** What `src/proxy.ts` says about who may reach what. */
export interface Guard {
  protectedPaths: string[];
  publicPaths: string[];
}

function stringsIn(source: string, name: string, where: string): string[] {
  const start = source.indexOf(`const ${name} = [`);
  if (start === -1) {
    throw new Error(
      `\`const ${name} = [\` is gone from ${where}. The guard's shape moved and this ` +
        `derivation is now reading nothing, which would sweep every route signed in and ` +
        `pass while /signin redirects away unmeasured.`,
    );
  }
  const end = source.indexOf("];", start);
  // The whole match rather than the capture group, quotes trimmed: the two are
  // the same string, and only the whole match is typed as always present.
  const found = [...source.slice(start, end).matchAll(/"[^"]+"/g)].map((match) =>
    match[0].slice(1, -1),
  );
  if (found.length === 0) {
    throw new Error(`${name} in ${where} is empty. See above — an empty guard is not a guard.`);
  }
  return found;
}

/**
 * `src/proxy.ts` read as **source text**, not imported.
 *
 * It imports `next/server`, which resolves only inside the framework's own
 * build; the same reason `primary-nav.test.ts` reads `navigation.tsx` as text
 * and `state-union-parity.test.ts` reads `types.ts` as text. What is being
 * taken is two literal arrays, which is exactly what a regex can hold.
 */
export function readGuard(root: string): Guard {
  const where = "src/proxy.ts";
  const source = readFileSync(join(root, where), "utf8");
  return {
    protectedPaths: stringsIn(source, "PROTECTED", where),
    publicPaths: stringsIn(source, "PUBLIC", where),
  };
}

/**
 * The same decision `proxy.ts`'s own `isProtected` makes, in the same order.
 *
 * Public wins over protected, and anything named by neither is public — which
 * is the router's behaviour, not a convenience. Getting this backwards would
 * sweep `/signin` with a session, and a session on `/signin` is a redirect to
 * the dashboard: the sweep would report a clean page it had never loaded.
 */
export function sessionFor(path: string, guard: Guard): "in" | "out" {
  const matches = (prefix: string) => path === prefix || path.startsWith(`${prefix}/`);
  if (guard.publicPaths.some(matches)) return "out";
  const isProtected = guard.protectedPaths.some((prefix) =>
    prefix === "/" ? path === "/" : matches(prefix),
  );
  return isProtected ? "in" : "out";
}

/**
 * `(admin)` and `(full-width-pages)` are organisation, not address.
 *
 * A parenthesised segment groups files under a shared layout and contributes
 * nothing to the URL, so `src/app/(admin)/(others-pages)/profile/page.tsx` is
 * `/profile`. Dropping them here rather than at the call site is what makes the
 * derived path comparable with what `proxy.ts` lists.
 */
function urlFor(segments: string[]): string | null {
  const addressed = segments.filter((segment) => !segment.startsWith("("));
  if (addressed.some((segment) => segment.startsWith("["))) return null;
  return `/${addressed.join("/")}`.replace(/\/$/, "") || "/";
}

/** Every `page.tsx` and `not-found.tsx` under `src/app`, depth first. */
function walk(root: string, here: string[], into: AppRoute[], guard: Guard): void {
  const directory = join(root, "src/app", ...here);
  for (const item of readdirSync(directory, { withFileTypes: true })) {
    if (item.isDirectory()) {
      walk(root, [...here, item.name], into, guard);
      continue;
    }
    if (item.name !== "page.tsx" && item.name !== "not-found.tsx") continue;
    // A `not-found.tsx` answers every address that matched nothing, so its
    // own position in the tree says nothing about how to reach it — but an
    // address that matches nothing reaches it, and that is the probe.
    const notFound = item.name === "not-found.tsx";
    const path = notFound ? null : urlFor(here);
    const probe = notFound ? NOT_FOUND_PROBE : undefined;
    into.push({
      file: ["src/app", ...here, item.name].join("/"),
      path,
      ...(probe ? { probe } : {}),
      session: sessionFor(path ?? probe ?? "/", guard),
    });
  }
}

/**
 * A route the application has, and a switch in `src/config/` that can take it
 * away.
 *
 * `/signup` is a `page.tsx` in every fork and a 404 in most of them: the page
 * answers `notFound()` unless `src/config/auth.ts` switches registration on.
 * A sweep that walked the file system and requested it would audit the 404
 * page under the sign-up form's name and report it clean — a lie of exactly
 * the shape an earlier issue was about, arriving by a switch rather than by an omission.
 * So the switch is read here, as source text like the guard, and a route it
 * turns off leaves the sweeps and is held to answering 404 instead.
 */
const SWITCHES: readonly { path: string; file: string; key: string }[] = [
  { path: "/signup", file: "src/config/auth.ts", key: "selfRegistration" },
];

/** Whether a switch is off, read as source text: `key: false` or `key: {`. */
function switchedOff(root: string, file: string, key: string): boolean {
  const source = readFileSync(join(root, file), "utf8").replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");
  const match = new RegExp(`\\b${key}:\\s*(false\\b|\\{)`).exec(source);
  if (!match) {
    throw new Error(
      `\`${key}: false\` or \`${key}: {\` is gone from ${file}. The switch's shape moved, and ` +
        `this derivation can no longer say whether its route is there to be swept.`,
    );
  }
  return match[1] === "false";
}

/** Every route under `src/app`, switched on or not, sorted by file. */
function everyRoute(root: string): AppRoute[] {
  const guard = readGuard(root);
  const found: AppRoute[] = [];
  walk(root, [], found, guard);
  if (found.length === 0) {
    throw new Error(
      "No routes found under src/app. The router's conventions moved and this derivation is " +
        "now returning an empty sweep, which passes for ever — the exact shape of the defect " +
        "this check was written for.",
    );
  }
  // Sorted so the sweep's order is stable across machines — `readdirSync` is not.
  return found.sort((a, b) => a.file.localeCompare(b.file));
}

function offPaths(root: string): Set<string> {
  return new Set(
    SWITCHES.filter(({ file, key }) => switchedOff(root, file, key)).map(({ path }) => path),
  );
}

/** Every route the application serves: what the sweeps request. */
export function appRoutes(root: string): AppRoute[] {
  const routes = everyRoute(root);
  const off = offPaths(root);
  return routes.filter((route) => route.path === null || !off.has(route.path));
}

/**
 * Every route the application has and a switch has turned off. Each must
 * answer 404, and `e2e/a11y.spec.ts` holds it to that.
 */
export function absentRoutes(root: string): AppRoute[] {
  const routes = everyRoute(root);
  const off = offPaths(root);
  return routes.filter((route) => route.path !== null && off.has(route.path));
}
