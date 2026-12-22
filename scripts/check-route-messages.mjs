/**
 * Every page names the route-scoped messages its screen reads, and no others.
 *
 * The root layout gives the browser every message namespace except the ones in
 * `routeScopedNamespaces` (`src/i18n/config.ts`) — `screens` above all, three
 * quarters of the catalogue. A page hands its own part over with
 * `<RouteMessages namespaces={["screens.orders"]}>`. Forget one and the screen
 * renders its keys instead of its words, in the browser only: the server
 * renders with the whole catalogue and a DOM test is given all of it. So this
 * follows each page's imports through `src/`, collects every
 * `"screens.<id>"` the files it reaches name, and compares.
 *
 * Usage:
 *   node scripts/check-route-messages.mjs           # fail on a page that disagrees
 *   node scripts/check-route-messages.mjs --write   # wrap or correct those pages
 */
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const args = process.argv.slice(2);
const rootAt = args.indexOf("--root");
const ROOT = resolve(rootAt === -1 ? "." : args[rootAt + 1]);
const WRITE = args.includes("--write");
const SRC = join(ROOT, "src");

/** The scoped namespaces, read from where the layout reads them. */
export function scopedNamespaces(root = ROOT) {
  const config = readFileSync(join(root, "src/i18n/config.ts"), "utf8");
  const list = config.match(/routeScopedNamespaces\s*=\s*\[([^\]]*)\]/);
  if (!list) throw new Error("routeScopedNamespaces not found in src/i18n/config.ts");
  return [...list[1].matchAll(/["']([^"']+)["']/g)].map((m) => m[1]);
}

const EXTENSIONS = ["", ".tsx", ".ts", ".mts", ".js", "/index.tsx", "/index.ts"];

function resolveImport(from, specifier, root) {
  let base;
  if (specifier.startsWith("@/")) base = join(root, "src", specifier.slice(2));
  else if (specifier.startsWith(".")) base = resolve(dirname(from), specifier);
  else return null;
  for (const ext of EXTENSIONS) {
    const file = base + ext;
    if (existsSync(file) && statSync(file).isFile()) return file;
  }
  return null;
}

/** Read and resolved once for every page, since the pages share most of what they reach. */
const cache = new Map();
function scan(file, root) {
  if (!cache.has(file)) {
    const text = readFileSync(file, "utf8");
    const imports = [...text.matchAll(IMPORT)]
      .map((m) => resolveImport(file, m[1], root))
      .filter((next) => next && next.startsWith(join(root, "src")));
    cache.set(file, { text, imports });
  }
  return cache.get(file);
}

const IMPORT = /(?:from\s+|import\s*\(\s*|^\s*import\s+)["']([^"']+)["']/gm;

/** Every `"<scoped>.<id>"` named by the files `entry` reaches, `entry` itself left out. */
export function reachedNamespaces(entry, root = ROOT, scoped = scopedNamespaces(root)) {
  const named = new RegExp(`["'\`](${scoped.join("|")})\\.([A-Za-z0-9_-]+)`, "g");
  const seen = new Set();
  const found = new Set();
  const queue = [entry];
  while (queue.length) {
    const file = queue.pop();
    if (seen.has(file)) continue;
    seen.add(file);
    const { text, imports } = scan(file, root);
    if (file !== entry) for (const m of text.matchAll(named)) found.add(`${m[1]}.${m[2]}`);
    queue.push(...imports);
  }
  return [...found].sort();
}

/** What a page declares, or `null` when it has no `<RouteMessages>`. */
export function declaredNamespaces(text) {
  const m = text.match(/<RouteMessages\s+namespaces=\{\[([^\]]*)\]\}/);
  return m ? [...m[1].matchAll(/["']([^"']+)["']/g)].map((x) => x[1]).sort() : null;
}

function pages(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) out.push(...pages(path));
    else if (name === "page.tsx") out.push(path);
  }
  return out;
}

const list = (names) => `[${names.map((n) => JSON.stringify(n)).join(", ")}]`;

/** Wraps the screen element (the JSX tag imported from `@/screens/`) in `<RouteMessages>`. */
function wrap(text, names) {
  const tags = [...text.matchAll(/import\s*\{([^}]*)\}\s*from\s*["']@\/screens\/[^"']+["']/g)]
    .flatMap((m) => m[1].split(","))
    .map((s) => s.trim())
    .filter((s) => /^[A-Z]/.test(s));
  for (const tag of tags) {
    const start = text.search(new RegExp(`<${tag}[\\s/>]`));
    if (start === -1) continue;
    // To the `/>` that closes it, stepping over `{…}` so an arrow's `>` does not end it.
    let depth = 0;
    let end = -1;
    for (let i = start; i < text.length; i += 1) {
      const c = text[i];
      if (c === "{") depth += 1;
      else if (c === "}") depth -= 1;
      else if (depth === 0 && c === "/" && text[i + 1] === ">") {
        end = i + 2;
        break;
      } else if (depth === 0 && c === ">" && i > start) {
        const close = text.indexOf(`</${tag}>`, i);
        if (close !== -1) end = close + `</${tag}>`.length;
        break;
      }
    }
    if (end === -1) continue;
    const element = text.slice(start, end);
    const wrapped = `<RouteMessages namespaces={${list(names)}}>${element}</RouteMessages>`;
    const body = text.slice(0, start) + wrapped + text.slice(end);
    const lastImport = [...body.matchAll(/^import[^;]*;\n/gm)].pop();
    const at = lastImport.index + lastImport[0].length;
    return (
      body.slice(0, at) + `import { RouteMessages } from "@/i18n/RouteMessages";\n` + body.slice(at)
    );
  }
  return null;
}

function main() {
  const scoped = scopedNamespaces();
  const problems = [];
  let written = 0;
  for (const page of pages(join(SRC, "app")).sort()) {
    const text = readFileSync(page, "utf8");
    const needed = reachedNamespaces(page, ROOT, scoped);
    const declared = declaredNamespaces(text);
    const name = relative(ROOT, page);
    if (declared === null && needed.length === 0) continue;
    if (declared !== null && list(declared) === list(needed)) continue;

    if (WRITE) {
      const next =
        declared === null
          ? wrap(text, needed)
          : text.replace(
              /(<RouteMessages\s+namespaces=\{)\[[^\]]*\](\})/,
              (_, open, close) => `${open}${list(needed)}${close}`,
            );
      if (next) {
        writeFileSync(page, next);
        written += 1;
        continue;
      }
    }
    if (declared === null) {
      problems.push(
        `${name}: its screen reads ${needed.join(", ")}, and the page hands over none.`,
      );
    } else {
      const missing = needed.filter((n) => !declared.includes(n));
      const extra = declared.filter((n) => !needed.includes(n));
      if (missing.length)
        problems.push(`${name}: reads ${missing.join(", ")} but does not name it.`);
      if (extra.length)
        problems.push(`${name}: names ${extra.join(", ")} and nothing it renders reads it.`);
    }
  }

  if (WRITE) console.log(`  ${written} page(s) written.`);
  if (problems.length) {
    console.error(
      `Route messages: ${problems.length} page(s) disagree with what they render.\n` +
        problems.map((p) => `  - ${p}`).join("\n") +
        `\n  Run \`node scripts/check-route-messages.mjs --write\`.`,
    );
    process.exit(1);
  }
  if (!WRITE) console.log("  Route messages: every page hands over what its screen reads.");
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) main();
