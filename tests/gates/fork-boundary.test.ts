/**
 * The fork boundary, proved in both directions.
 *
 * `panel-foundation` has always said a fork deletes `src/demo/` wholesale and
 * that nothing outside it imports from it. **The second half was untrue
 * twenty-four times** when an earlier issue measured it, all from `src/app/`, so a fork
 * following the documented procedure would have deleted a directory the
 * application still imported from.
 *
 * Most of those twenty-four were fine, which is the point: a route that
 * renders a demo chart is deleted along with the demo, and the admin layout
 * wires the notification bell to a demo source and says so in a comment. A
 * rule that cannot tell those from a leak into `src/components/` reports
 * everything, which is the same as reporting nothing.
 *
 * So the fixtures here are three repositories rather than two — a base, a
 * fork, and a base with the leak — because the manifest means opposite things
 * on each side of the fork and both meanings need proving.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";

import { repoRoot } from "../support/files.ts";

const SCANNER = resolve(repoRoot, "scripts/check-fork-boundary.mjs");

interface Run {
  exitCode: number;
  output: string;
}

function scan(root: string): Run {
  try {
    return {
      exitCode: 0,
      output: execFileSync(process.execPath, [SCANNER, "--root", root], {
        encoding: "utf8",
        stdio: ["ignore", "pipe", "pipe"],
      }),
    };
  } catch (error) {
    const failure = error as { status?: number; stdout?: string; stderr?: string };
    return {
      exitCode: failure.status ?? 1,
      output: `${failure.stdout ?? ""}${failure.stderr ?? ""}`,
    };
  }
}

interface FixtureOptions {
  manifest?: Record<string, unknown>;
  forked?: boolean;
  /** `null` for a directory with no `package.json` at all. */
  packageName?: string | null;
}

const MANIFEST = {
  baseRemote: "git@example.invalid:base.git",
  baseName: "base-panel",
  delete: ["src/demo", "src/app/(showcase)"],
  replace: ["src/config/brand.ts"],
  inheritedClean: ["src/components", "src/lib"],
};

/** A repository shaped like this one, small enough to reason about. */
function fixture(
  files: Record<string, string>,
  { manifest = MANIFEST, forked = false, packageName = "base-panel" }: FixtureOptions = {},
): string {
  const root = mkdtempSync(join(tmpdir(), "fork-boundary-"));
  writeFileSync(join(root, "fork.manifest.json"), JSON.stringify(manifest, null, 2));
  // Every repository has one, and the base's name is now part of what this
  // scanner checks. `null` writes none, which is a real state: a fixture
  // directory that is not a package.
  if (packageName !== null) {
    writeFileSync(
      join(root, "package.json"),
      `${JSON.stringify({ name: packageName }, null, 2)}\n`,
    );
  }
  if (forked) writeFileSync(join(root, ".base-version"), "0000000\n");
  for (const [path, contents] of Object.entries(files)) {
    const full = join(root, path);
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, contents);
  }
  return root;
}

const BASE_FILES = {
  "src/demo/source.ts": "export const demo = 1;\n",
  "src/app/(showcase)/page.tsx":
    'import { demo } from "@/demo/source";\nexport default () => demo;\n',
  "src/config/brand.ts": "export const brand = {};\n",
  "src/components/ui/button.tsx": "export const Button = () => null;\n",
};

const clean = (root: string) => rmSync(root, { recursive: true, force: true });

/* ---- The base ---------------------------------------------------------- */

test("a base whose demo importers are all declared passes", () => {
  const root = fixture(BASE_FILES);
  try {
    const { exitCode, output } = scan(root);
    assert.equal(exitCode, 0, output);
    assert.match(output, /fork boundary clean/);
  } finally {
    clean(root);
  }
});

test("a demo import from a layer every fork inherits is caught", () => {
  // The line the manifest may not be widened past. This is the base depending
  // on what a fork throws away, rather than a fork's edit surface.
  const root = fixture({
    ...BASE_FILES,
    "src/components/ui/bell.tsx":
      'import { demo } from "@/demo/source";\nexport const Bell = demo;\n',
  });
  try {
    const { exitCode, output } = scan(root);
    assert.equal(exitCode, 1);
    assert.match(output, /src\/components\/ui\/bell\.tsx imports from src\/demo\//);
    assert.match(output, /would not build/, "must say why it matters, not only that it is a rule");
  } finally {
    clean(root);
  }
});

test("declaring a shared layer as a fork's edit surface is itself refused", () => {
  const root = fixture(BASE_FILES, {
    manifest: { ...MANIFEST, replace: [...MANIFEST.replace, "src/components/ui/button.tsx"] },
  });
  try {
    const { exitCode, output } = scan(root);
    assert.equal(exitCode, 1);
    assert.match(output, /inherits unchanged/);
  } finally {
    clean(root);
  }
});

test("a manifest naming a path that has moved is caught", () => {
  // Otherwise `scripts/fork.sh` fails halfway through, on somebody else's
  // machine, with the repository half-forked.
  const withoutDemo = { ...BASE_FILES };
  delete (withoutDemo as Partial<typeof BASE_FILES>)["src/demo/source.ts"];
  const root = fixture(withoutDemo);
  try {
    const { exitCode, output } = scan(root);
    assert.equal(exitCode, 1);
    assert.match(output, /lists "src\/demo" under delete, and it does not exist/);
  } finally {
    clean(root);
  }
});

/* ---- The base's own name ----------------------------------------------- */

test("a base named after a product is caught", () => {
  /**
   * The defect this rule was written for. `package.json` was called
   * after the base and a product through every green pipeline this
   * repository has run, because the ten scanners walk `src/` and this is
   * metadata — the same reason `globals.css` went unread for three rounds.
   */
  const root = fixture(BASE_FILES, { packageName: "someproduct-panel" });
  try {
    const { exitCode, output } = scan(root);
    assert.equal(exitCode, 1);
    assert.match(output, /package\.json is called "someproduct-panel"/);
    assert.match(output, /may not carry a product's name/);
    assert.match(output, /scripts\/fork\.sh does that from the slug/, "must name the way out");
  } finally {
    clean(root);
  }
});

test("a base that declares no name to be held to is caught", () => {
  // The scanner may not carry a list of product names — that would be the leak
  // it is checking for — so the declaration is the whole rule. Without it there
  // is nothing to compare against, and silently checking nothing is how a gate
  // stops being one.
  const withoutName: Record<string, unknown> = { ...MANIFEST };
  delete withoutName.baseName;
  const root = fixture(BASE_FILES, { manifest: withoutName });
  try {
    const { exitCode, output } = scan(root);
    assert.equal(exitCode, 1);
    assert.match(output, /declares no "baseName"/);
  } finally {
    clean(root);
  }
});

test("a fork keeps its own product's name", () => {
  /**
   * The half that makes the rule usable. In a fork the package *should* be
   * named after the product — `scripts/fork.sh` renames it from the slug — so
   * a rule that fired here would be telling a fork off for having forked.
   */
  const root = fixture(
    { "src/config/brand.ts": "export const brand = {};\n" },
    { forked: true, packageName: "someproduct-panel" },
  );
  try {
    const { exitCode, output } = scan(root);
    assert.equal(exitCode, 0, output);
  } finally {
    clean(root);
  }
});

/* ---- The fork ---------------------------------------------------------- */

test("a fork with the deleted paths still gone passes", () => {
  const root = fixture(
    {
      "src/config/brand.ts": "export const brand = {};\n",
      "src/components/ui/button.tsx": "export const Button = () => null;\n",
    },
    { forked: true },
  );
  try {
    const { exitCode, output } = scan(root);
    assert.equal(exitCode, 0, output);
    assert.match(output, /still gone/);
  } finally {
    clean(root);
  }
});

test("a fork that let an upstream merge restore the demo is caught", () => {
  /**
   * The failure this mode exists for, and it is not hypothetical — it was
   * reproduced on the trial fork. An upstream change to a file inside
   * `src/demo/` arrives as a modify/delete conflict and git *leaves upstream's
   * copy in the tree*. `git add -A && git commit` then restores the whole
   * directory, quietly, and the fork still builds.
   */
  const root = fixture(
    {
      "src/demo/source.ts": "export const demo = 1;\n",
      "src/config/brand.ts": "export const brand = {};\n",
    },
    { forked: true },
  );
  try {
    const { exitCode, output } = scan(root);
    assert.equal(exitCode, 1);
    assert.match(output, /"src\/demo" is back/);
    assert.match(output, /upstream merge has restored it/);
  } finally {
    clean(root);
  }
});

/* ---- Against this repository ------------------------------------------- */

test("this repository satisfies its own fork boundary", () => {
  const { exitCode, output } = scan(repoRoot);
  assert.equal(exitCode, 0, output);
});

/** The manifest and the script cannot describe different procedures. */
test("scripts/fork.sh reads the manifest rather than repeating it", (t) => {
  // fork.sh is fork tooling: a fork deletes it once it has run.
  if (!existsSync(resolve(repoRoot, "scripts/fork.sh"))) return t.skip("forked: fork.sh is gone");
  const script = execFileSync("cat", [resolve(repoRoot, "scripts/fork.sh")], { encoding: "utf8" });
  assert.match(script, /fork\.manifest\.json/);
  for (const path of ["src/demo", "src/app/(admin)/(others-pages)"]) {
    assert.ok(
      !script.includes(`rm -rf ${path}`),
      `fork.sh hardcodes "${path}". The manifest is the one declaration; a second one drifts.`,
    );
  }
});
