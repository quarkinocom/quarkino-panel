/**
 * File collection for the tests that read source rather than run it.
 *
 * Deliberately not `fs.glob`: it is still experimental, it prints a warning on
 * every run, and its type only landed in `@types/node` 22 — so using it here
 * would have meant a dependency bump to satisfy a directory walk. `readdir`
 * with `recursive` does the same job and is typed in the version this repo
 * already has.
 *
 * Everything here is relative. These modules are imported through Node's type
 * stripping, which cannot resolve the `@/` alias.
 */
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join, resolve } from "node:path";

/** The repository root, derived from this file rather than from `cwd`. */
export const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");

export interface SourceFile {
  /** Repo-relative, so failure messages are clickable. */
  path: string;
  source: string;
}

const DEFAULT_EXTENSIONS = [".tsx", ".ts"];

/**
 * Every source file under the given repo-relative directories.
 *
 * A directory that does not exist throws rather than returning nothing: a
 * silently empty scan is how a gate goes green while covering nothing at all.
 */
export function readSourceFiles(
  directories: string[],
  extensions: string[] = DEFAULT_EXTENSIONS,
): SourceFile[] {
  const paths: string[] = [];

  for (const directory of directories) {
    const entries = readdirSync(resolve(repoRoot, directory), {
      recursive: true,
      withFileTypes: true,
    });
    for (const entry of entries) {
      if (!entry.isFile()) continue;
      if (!extensions.some((extension) => entry.name.endsWith(extension))) continue;
      // `parentPath` is absolute; make it repo-relative again so a failure
      // message names the file the way an editor and a diff both do.
      const absolute = join(entry.parentPath, entry.name);
      paths.push(absolute.slice(repoRoot.length + 1));
    }
  }

  paths.sort();
  return paths.map((path) => ({ path, source: readFileSync(resolve(repoRoot, path), "utf8") }));
}
