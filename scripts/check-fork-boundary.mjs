#!/usr/bin/env node
/**
 * Keeps the fork procedure true.
 *
 * `panel-foundation` says a fork deletes `src/demo/` wholesale, and CLAUDE.md
 * states the rule as "nothing outside it imports from it". **That rule was
 * being broken twenty-four times** when it was measured — every one of them
 * from `src/app/` — so a fork following the documented procedure would have
 * deleted a directory the application still imported from and got a build
 * failure for its trouble.
 *
 * The interesting part is that most of those twenty-four were *fine*. A route
 * that renders a demo chart is deleted along with the demo; the admin layout
 * wires the notification bell to a demo source and says so in a comment, and a
 * fork rewrites that file on day one. The rule as written could not tell those
 * apart from a leak into `src/components/`, so it said everything was a
 * violation, which is the same as saying nothing is.
 *
 * `fork.manifest.json` is what makes the difference expressible: a file is
 * **deleted** by a fork, **replaced** by a fork, or **inherited unchanged**.
 * Only the third kind may not touch `src/demo/`, and that is a rule with teeth.
 *
 * `--root` points it at a fixture, the way the other scanners take one.
 */
import { readFileSync, existsSync } from "node:fs";
import { glob } from "node:fs/promises";
import { join } from "node:path";

const rootFlag = process.argv.indexOf("--root");
const root = rootFlag === -1 ? "." : process.argv[rootFlag + 1];
const manifestPath = join(root, "fork.manifest.json");

if (!existsSync(manifestPath)) {
  console.error(`  ${manifestPath} is missing. It is what the fork procedure is checked against.`);
  process.exit(1);
}
const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));

let failures = 0;
const fail = (message) => {
  failures++;
  console.error(`  ${message}`);
};

/* ---- Which repository is this? ---------------------------------------- */

/**
 * A fork records the base commit it was cut from, and that file is the only
 * reliable way to tell the two apart — a fork is a clone with some files
 * removed, and it looks exactly like the base until it has been forked.
 *
 * The distinction matters because the manifest means opposite things on each
 * side. In the base it is a *plan*: these paths must exist, or the procedure
 * fails halfway through on somebody else's machine. In a fork it is a *record*:
 * these paths must be gone, and must stay gone through every upstream merge.
 *
 * The trial fork found this. The first version asserted "these paths exist"
 * everywhere, so the fork it had just created failed its own lint — which is a
 * good way to learn that a gate written for one repository was about to be
 * inherited by two.
 */
const forked = existsSync(join(root, ".base-version"));

if (forked) {
  // An upstream merge can bring a deleted directory back: git restores a path
  // the fork removed if the base changed a file inside it and the fork's
  // deletion is not part of the merge base. Silently, and it builds.
  for (const path of manifest.delete ?? []) {
    if (existsSync(join(root, path))) {
      fail(
        `"${path}" is back. A fork deletes it, so an upstream merge has restored it — ` +
          `delete it again and commit that as part of the merge.`,
      );
    }
  }
} else {
  // A procedure naming a path that has moved is a procedure that fails halfway
  // through, with the repository half-forked.
  for (const group of ["delete", "replace"]) {
    for (const path of manifest[group] ?? []) {
      if (!existsSync(join(root, path))) {
        fail(`fork.manifest.json lists "${path}" under ${group}, and it does not exist.`);
      }
    }
  }
}

/* ---- The base does not carry a product's name ------------------------- */

/**
 * `package.json` names one of the two products, and no scanner opens it.
 *
 * Non-negotiable 1 is *no product vocabulary in the base*, with the test
 * "could this file drop into the other fork unchanged?" — and the answer for a
 * package named after the base and a product is no. It survived every green
 * pipeline this repository has run because the ten scanners walk `src/` and
 * this is metadata. `globals.css` is the same lesson, and this is the third
 * file a rule could not reach.
 *
 * **The scanner does not name a product**, deliberately. `panel-foundation` is
 * explicit that catching product vocabulary in general is a review
 * responsibility and not a lint rule, and a scanner carrying a list of the two
 * products' names would be the very leak it is checking for. So the base
 * declares its own package name once, in the manifest beside `baseRemote`, and
 * this holds it to it — the declaration is the review decision, the gate keeps
 * it true, which is the bargain `PILLS` and `NOT_A_PRIMITIVE` already have.
 *
 * **Base mode only.** In a fork the package *should* be named after the
 * product, and `scripts/fork.sh` renames it from the slug it is given. A rule
 * that fired there would be telling a fork off for having forked.
 */
if (!forked) {
  const packagePath = join(root, "package.json");
  if (manifest.baseName === undefined) {
    fail(
      `fork.manifest.json declares no "baseName", so nothing says what package.json should ` +
        `be called while this is the base. Add it beside "baseRemote".`,
    );
  } else if (existsSync(packagePath)) {
    const name = JSON.parse(readFileSync(packagePath, "utf8")).name;
    if (name !== manifest.baseName) {
      fail(
        `package.json is called "${name}" and fork.manifest.json says the base is ` +
          `"${manifest.baseName}". The base may not carry a product's name — a fork renames ` +
          `it, and scripts/fork.sh does that from the slug.`,
      );
    }
  }
}

/* ---- Nothing inherited unchanged may touch what a fork deletes --------- */

const deleted = manifest.delete ?? [];
const declared = [...deleted, ...(manifest.replace ?? [])];
const inside = (file, prefix) => file === prefix || file.startsWith(`${prefix}/`);

/** `@/demo/…`, `../demo/…`, `./demo/…` — every way to name it. */
const IMPORT = /(?:from|import)\s*\(?\s*["'](?:@\/|(?:\.\.?\/)+)demo\/[^"']*["']/g;

const files = [];
for await (const file of glob(`${join(root, "src")}/**/*.{ts,tsx}`)) {
  files.push(file.replace(/\\/g, "/"));
}

let checked = 0;
for (const file of files) {
  const relative = root === "." ? file : file.slice(root.length + 1);
  if (deleted.some((path) => inside(relative, path))) continue; // it goes too
  checked++;

  const source = readFileSync(file, "utf8");
  IMPORT.lastIndex = 0;
  if (!IMPORT.test(source)) continue;

  if (declared.some((path) => inside(relative, path))) continue; // deleted or rewritten
  fail(
    `${relative} imports from src/demo/, and fork.manifest.json does not say a fork deletes ` +
      `or replaces it. Either move the import out, or declare the file — a fork that deletes ` +
      `src/demo/ by the documented procedure would not build.`,
  );
}

/* ---- The base proper stays clean regardless ---------------------------- */

// The manifest is a declaration, and a declaration can be widened. This is the
// line it may not be widened past: the shared layers are the ones both forks
// inherit unchanged, and a demo import there is not a fork's edit surface, it
// is the base depending on what a fork throws away.
for (const prefix of manifest.inheritedClean ?? []) {
  for (const path of declared) {
    if (inside(path, prefix)) {
      fail(
        `fork.manifest.json declares "${path}", which is inside "${prefix}" — a layer every ` +
          `fork inherits unchanged. A fork's edit surface cannot reach in there.`,
      );
    }
  }
}

if (failures) {
  console.error(`\n${failures} fork-boundary problem(s).\n`);
  process.exit(1);
}
console.log(
  forked
    ? `fork boundary clean: ${checked} files checked; the ${deleted.length} path(s) a fork ` +
        `deletes are still gone, and nothing imports from them.`
    : `fork boundary clean: ${checked} files checked, ` +
        `${deleted.length} path(s) a fork deletes, ${(manifest.replace ?? []).length} it replaces.`,
);
