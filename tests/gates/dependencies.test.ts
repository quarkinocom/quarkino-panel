import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import test from "node:test";

/**
 * Every package in `package.json` is used by something.
 *
 * Five were not: `@tailwindcss/forms` and `autoprefixer`, registered as a
 * PostCSS plugin nowhere; `react-dropzone`, replaced and never removed; and
 * `@eslint/eslintrc` and `@types/react-transition-group`, left by the template.
 * Every fork installs what the base lists, and `npm audit` reports on it.
 *
 * **"Imported by nothing" is not the rule**, because a grep for imports finds
 * seventeen names here and twelve of them are needed. So a package counts as
 * used when any of these holds, and each is a way a real one is reached:
 *
 * - it is imported — `from`, `import()`, `require()` or `require.resolve()`,
 *   because `react-apexcharts` arrives through `dynamic()` and
 *   `openapi-typescript` is resolved for its path rather than imported;
 * - it is a **peer** of a package that is used — `@tiptap/pm` is named by
 *   nothing and needed by every Tiptap extension;
 * - an npm script runs one of its binaries — `tsc` is `typescript`;
 * - a root config file names it in a string — PostCSS, Prettier and the SVG
 *   loader are registered that way;
 * - it is `@types/X` and `X` is installed, or `X` is `node`. This is the clause
 *   that would have caught `@types/react-transition-group`: types for a
 *   package that is not there are types for nothing.
 *
 * Five FullCalendar packages and `@react-jvectormap/world` are imported only
 * from `src/demo/`, which a fork deletes, so `fork.sh` removes them with it —
 * from the list the second test below holds to the tree.
 */

const ROOT = resolve(import.meta.dirname, "../..");
const SOURCE_DIRS = ["src", "tests", "e2e", "scripts"];
const SOURCE = /\.(?:[cm]?[jt]sx?|css)$/;

type Manifest = {
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  scripts?: Record<string, string>;
};

type Installed = (name: string) => {
  peerDependencies?: Record<string, string>;
  bin?: string | Record<string, string>;
} | null;

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");

function importedIn(name: string, text: string): boolean {
  const quoted = `["'\`]${escape(name)}(?:/[^"'\`]*)?["'\`]`;
  return new RegExp(
    `(?:\\bfrom\\s*|\\bimport\\s*\\(\\s*|\\brequire(?:\\.resolve)?\\s*\\(\\s*|@import\\s+|@plugin\\s+|^\\s*import\\s+)${quoted}`,
    "m",
  ).test(text);
}

function binaries(meta: ReturnType<Installed>, name: string): string[] {
  if (!meta?.bin) return [];
  if (typeof meta.bin === "string") return [name.split("/").pop()!];
  return Object.keys(meta.bin);
}

/** The packages `package.json` lists and nothing reaches. */
function unused(
  manifest: Manifest,
  sources: string[],
  configs: string[],
  installed: Installed,
): string[] {
  const declared = [
    ...Object.keys(manifest.dependencies ?? {}),
    ...Object.keys(manifest.devDependencies ?? {}),
  ];
  const scripts = Object.values(manifest.scripts ?? {}).join("\n");

  const direct = (name: string): boolean => {
    if (name.startsWith("@types/")) {
      const typed = name.slice("@types/".length).replace(/^(.+)__(.+)$/, "@$1/$2");
      return typed === "node" || declared.includes(typed);
    }
    if (sources.some((text) => importedIn(name, text))) return true;
    if (configs.some((text) => new RegExp(`["'\`]${escape(name)}["'\`]`).test(text))) return true;
    return binaries(installed(name), name).some((bin) =>
      new RegExp(
        `(?:^|[\\s&;|(])(?:npx\\s+)?${escape(bin)}(?=\\s|$)|--import[= ]${escape(bin)}\\b`,
        "m",
      ).test(scripts),
    );
  };

  // A peer of something used is used. Walked to a fixed point, because a peer
  // can have peers of its own.
  const used = new Set(declared.filter(direct));
  for (let grew = true; grew;) {
    grew = false;
    for (const name of [...used]) {
      for (const peer of Object.keys(installed(name)?.peerDependencies ?? {})) {
        if (declared.includes(peer) && !used.has(peer)) {
          used.add(peer);
          grew = true;
        }
      }
    }
  }
  return declared.filter((name) => !used.has(name)).sort();
}

/** Every source file under `dir`, keyed by its path from the root. */
function walk(dir: string, out = new Map<string, string>()): Map<string, string> {
  for (const entry of readdirSync(join(ROOT, dir))) {
    if (entry === "node_modules" || entry === "generated" || entry.startsWith(".")) continue;
    const path = `${dir}/${entry}`;
    if (statSync(join(ROOT, path)).isDirectory()) walk(path, out);
    else if (SOURCE.test(entry)) out.set(path, readFileSync(join(ROOT, path), "utf8"));
  }
  return out;
}

function tree(): Map<string, string> {
  const files = new Map<string, string>();
  for (const dir of SOURCE_DIRS) if (existsSync(join(ROOT, dir))) walk(dir, files);
  return files;
}

const manifest = () => JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8")) as Manifest;

function rootConfigs(): string[] {
  return readdirSync(ROOT)
    .filter((entry) => /\.(?:[cm]?[jt]s)$/.test(entry))
    .map((entry) => readFileSync(join(ROOT, entry), "utf8"));
}

const installedHere: Installed = (name) => {
  const path = join(ROOT, "node_modules", name, "package.json");
  return existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : null;
};

test("every package the manifest lists is reached by something", () => {
  const configs = rootConfigs();
  const dead = unused(manifest(), [...tree().values(), ...configs], configs, installedHere);
  assert.deepEqual(
    dead,
    [],
    `nothing imports, peers, runs or configures ${dead.join(", ")}.\n` +
      `  npm uninstall ${dead.join(" ")}`,
  );
});

/**
 * `demoDependencies` in `fork.manifest.json` is the set `fork.sh` removes, and
 * it is derived here rather than trusted: the tree a fork will have — `delete`
 * gone, each `replace` file swapped for its `fork-template/` copy where there
 * is one, the fork tooling gone — and what that tree leaves unused. A demo that
 * gains a package, or a base component that starts using a calendar package,
 * moves the derived set and fails this until the list agrees.
 *
 * Only in the base: in a fork the deletion has already happened, the packages
 * are already gone, and the first test above is the whole rule.
 */
test("the packages a fork drops with the demo are exactly the ones only the demo used", (t) => {
  if (existsSync(join(ROOT, ".base-version"))) return t.skip("a fork has already dropped them");
  const fork = JSON.parse(readFileSync(join(ROOT, "fork.manifest.json"), "utf8")) as {
    delete?: string[];
    replace?: string[];
    forkTooling?: string[];
    demoDependencies?: string[];
  };
  const under = (path: string, roots: string[] = []) =>
    roots.some((root) => path === root || path.startsWith(`${root}/`));

  const after = new Map(
    [...tree()].filter(([path]) => !under(path, fork.delete) && !under(path, fork.forkTooling)),
  );
  for (const path of fork.replace ?? []) {
    const template = join(ROOT, "fork-template", path);
    if (existsSync(template)) after.set(path, readFileSync(template, "utf8"));
  }

  const configs = rootConfigs();
  const derived = unused(manifest(), [...after.values(), ...configs], configs, installedHere);
  assert.deepEqual(
    derived,
    [...(fork.demoDependencies ?? [])].sort(),
    "fork.manifest.json's demoDependencies is not what deleting the demo leaves unused",
  );
});

test("the rule reports what nothing reaches, and none of the five ways a package is reached", () => {
  const installed: Installed = (name) =>
    ({
      "@tiptap/react": { peerDependencies: { "@tiptap/pm": "*" } },
      typescript: { bin: { tsc: "bin/tsc" } },
      tsx: { bin: "dist/cli.mjs" },
    })[name] ?? {};
  const manifest: Manifest = {
    dependencies: {
      "@tiptap/react": "1",
      "@tiptap/pm": "1",
      "react-apexcharts": "1",
      "openapi-typescript": "1",
      "@tailwindcss/postcss": "1",
      "react-dropzone": "1",
      autoprefixer: "1",
    },
    devDependencies: {
      typescript: "1",
      tsx: "1",
      "@types/node": "1",
      "@types/react-transition-group": "1",
    },
    scripts: { typecheck: "tsc --noEmit", test: "node --import tsx --test" },
  };
  const sources = [
    `import { EditorContent } from "@tiptap/react";`,
    `const Chart = dynamic(() => import("react-apexcharts"), { ssr: false });`,
    `const manifestPath = require.resolve("openapi-typescript/package.json");`,
    // Named in prose is not a use.
    "// `react-dropzone`'s `getRootProps()` would add a tab stop",
  ];
  const configs = [`module.exports = { plugins: { "@tailwindcss/postcss": {} } };`];

  assert.deepEqual(unused(manifest, sources, configs, installed), [
    "@types/react-transition-group",
    "autoprefixer",
    "react-dropzone",
  ]);
});
