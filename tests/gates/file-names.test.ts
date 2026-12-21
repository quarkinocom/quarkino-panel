import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import test from "node:test";

/**
 * The file-naming convention, as a rule rather than a habit.
 *
 * `component-standards` writes it down under *File names*. In short, a file
 * under `src/` is named one of three ways, and which one says what it holds:
 *
 * - **after the one thing it exports** — `PascalCase` for a component
 *   (`ComponentCard.tsx` exports `ComponentCard`), `useX` for a hook;
 * - **after its subject, in kebab-case** — a module, or a family of
 *   components that belong together (`auth-chrome.tsx` exports three);
 * - **inside `src/components/ui/`, kebab-case always**, the shadcn convention
 *   every primitive there already follows.
 *
 * The catalogue's `cells/` and `entries/` are named after their entry, and
 * export it as `<entry>Cell` and `<entry>Entry`.
 *
 * What the rule refuses, and every one of these had happened: a camelCase
 * module (`localStore.ts`, four times); a PascalCase file whose component is
 * spelled differently (`PageBreadCrumb.tsx` exporting `PageBreadcrumb` — a
 * case-only difference, which a case-insensitive filesystem cannot see); and a
 * PascalCase file named after something it does not export (`ThemeContext.tsx`
 * exporting `ThemeProvider`, and a demo `DropZone.tsx` exporting
 * `DropzoneComponent`).
 *
 * `src/app/` is not read: its names are Next's (`page.tsx`, `layout.tsx`,
 * `not-found.tsx`), and the framework already refuses the wrong ones.
 */

const ROOT = resolve(import.meta.dirname, "../..");

const KEBAB = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const PASCAL = /^[A-Z][A-Za-z0-9]*$/;
const HOOK = /^use[A-Z][A-Za-z0-9]*$/;

const exports = (source: string, name: string) =>
  new RegExp(
    String.raw`export\s+(?:default\s+)?(?:async\s+)?(?:function|const|let|class)\s+${name}\b` +
      String.raw`|export\s+default\s+${name}\b|export\s*\{[^}]*\b${name}\b[^}]*\}`,
  ).test(source);

const lowerFirst = (name: string) => name[0]!.toLowerCase() + name.slice(1);

/** What is wrong with one file's name, or `null`. `path` is from the root. */
function verdict(path: string, source: string): string | null {
  const file = path.split("/").pop()!;
  const match = /^(.+?)(\.d)?\.(tsx?)$/.exec(file);
  if (!match || match[2]) return null;
  const name = match[1]!;
  const dir = path.slice(0, path.length - file.length - 1);

  if (dir === "src/components/ui") {
    return KEBAB.test(name) ? null : "a primitive's file is kebab-case, like every other in ui/";
  }
  if (dir === "src/catalog/cells" || dir === "src/catalog/entries") {
    const kind = dir.endsWith("cells") ? "Cell" : "Entry";
    if (!PASCAL.test(name)) return "a catalogue file is named after its entry";
    return exports(source, `${lowerFirst(name)}${kind}`)
      ? null
      : `a catalogue file named ${name} exports ${lowerFirst(name)}${kind}`;
  }
  if (KEBAB.test(name)) return null;
  if (HOOK.test(name) || PASCAL.test(name)) {
    return exports(source, name)
      ? null
      : `named after ${name}, and exports nothing called that — name it after what it exports, or after its subject in kebab-case`;
  }
  return "neither PascalCase after its export, useX after its hook, nor kebab-case after its subject";
}

function walk(dir: string, out: [string, string][] = []): [string, string][] {
  for (const entry of readdirSync(join(ROOT, dir))) {
    const path = `${dir}/${entry}`;
    if (path === "src/app" || path === "src/lib/api/generated") continue;
    if (statSync(join(ROOT, path)).isDirectory()) walk(path, out);
    else if (/\.tsx?$/.test(entry)) out.push([path, readFileSync(join(ROOT, path), "utf8")]);
  }
  return out;
}

test("every file under src/ is named after its export, its hook or its subject", () => {
  const files = walk("src");
  assert.ok(files.length > 500, `read ${files.length} files — the walk has stopped reaching`);
  const wrong = files.flatMap(([path, source]) => {
    const reason = verdict(path, source);
    return reason ? [`${path}: ${reason}`] : [];
  });
  assert.deepEqual(wrong, []);
});

test("the rule refuses each shape that had happened, and admits each that is right", () => {
  const cases: [string, string, boolean][] = [
    ["src/components/common/ComponentCard.tsx", "export default function ComponentCard() {}", true],
    ["src/components/auth/auth-chrome.tsx", "export function AuthHeading() {}", true],
    ["src/lib/api/react/SessionProvider.tsx", "export function SessionProvider() {}", true],
    ["src/hooks/useNow.tsx", "export function useNow() {}", true],
    ["src/components/ui/time-picker.tsx", "export function TimePicker() {}", true],
    ["src/catalog/cells/Button.tsx", "export const buttonCell = () => null;", true],
    ["src/catalog/entries/Button.ts", "export const buttonEntry = {};", true],
    ["src/svg.d.ts", "declare module '*.svg';", true],
    ["src/lib/help/localStore.ts", "export const store = {};", false],
    ["src/components/common/PageBreadCrumb.tsx", "export default PageBreadcrumb;", false],
    ["src/context/ThemeContext.tsx", "export const ThemeProvider = () => null;", false],
    [
      "src/demo/form-elements/DropZone.tsx",
      "export default function DropzoneComponent() {}",
      false,
    ],
    ["src/components/ui/TimePicker.tsx", "export function TimePicker() {}", false],
    ["src/catalog/cells/Button.tsx", "export const badgeCell = () => null;", false],
  ];
  for (const [path, source, admitted] of cases) {
    assert.equal(verdict(path, source) === null, admitted, path);
  }
});
