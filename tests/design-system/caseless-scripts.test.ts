/**
 * No tracking, case or hard break on text that can be Persian.
 *
 * Persian is cursive and caseless. `uppercase` does nothing to it, and
 * `tracking-*` breaks it: CSS Text 3 lets a browser letter-space a cursive
 * script by breaking the joins, and WebKit does — one label at 0.1em went from
 * 97.44px to 119.04px there, against +2.4px in Chromium and Firefox, which
 * suppress it. `small-caps` has no Persian form, and `break-all` splits a
 * joined word in the middle of a letter's connection.
 *
 * So a label that wants to shout in English says `eyebrow`, or `caps` for
 * case alone. Both are defined in `globals.css` and reset themselves under an
 * Arabic-script `lang`. This holds that to be the only way in: a raw utility
 * anywhere else fails, unless it is listed below with the reason it cannot
 * reach Persian text.
 */
import assert from "node:assert/strict";
import test from "node:test";

import { readSourceFiles } from "../support/files.ts";

const FORBIDDEN =
  /(?<![\w-])(uppercase|tracking-(?:wide|wider|widest)|small-caps|break-all)(?![\w-])/g;

/** Written reasons, per file and token. An entry nothing uses fails. */
const EXEMPT: Record<string, { token: string; reason: string }[]> = {
  "src/components/ui/menu-parts.tsx": [
    {
      token: "tracking-widest",
      reason: "a shortcut is key legends (⌘, K, Shift), Latin in every locale",
    },
  ],
  "src/components/ui/password-strength.ts": [
    { token: "uppercase", reason: "a password rule's kind, not a class" },
  ],
  "src/catalog/cells/PasswordInput.tsx": [
    { token: "uppercase", reason: "a password rule's kind, not a class" },
  ],
  "src/catalog/entries/PasswordInput.ts": [
    { token: "uppercase", reason: "the entry's prose names the rule kind" },
  ],
};

/** Comments out, so an explanation that names a utility is not a use of it. */
function code(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, (match) => match.replace(/[^\n]/g, " "))
    .replace(/(^|[^:"'`])\/\/.*$/gm, "$1");
}

/** In a stylesheet, the only place a utility is used is an `@apply`. */
function applied(source: string): string {
  return code(source)
    .split("\n")
    .map((line) => (/^\s*@apply\b/.test(line) ? line : ""))
    .join("\n");
}

test("no raw case, tracking or hard break outside the utilities that reset themselves", () => {
  const offences: string[] = [];
  const used = new Set<string>();

  for (const { path, source } of readSourceFiles(["src"], [".ts", ".tsx", ".css"])) {
    const text = path.endsWith(".css") ? applied(source) : code(source);
    text.split("\n").forEach((line, index) => {
      for (const match of line.matchAll(FORBIDDEN)) {
        const token = match[1]!;
        const exempt = EXEMPT[path]?.find((entry) => entry.token === token);
        if (exempt) {
          used.add(`${path}|${token}`);
          continue;
        }
        offences.push(`  ${path}:${index + 1}  ${token}`);
      }
    });
  }

  assert.deepEqual(
    offences,
    [],
    `\nThese can land on Persian text, which has no case and must not be letter-spaced.\n` +
      `Use \`eyebrow\` (case and tracking) or \`caps\` (case) — both reset under fa.\n\n${offences.join("\n")}\n`,
  );

  const stale = Object.entries(EXEMPT).flatMap(([path, entries]) =>
    entries
      .filter((entry) => !used.has(`${path}|${entry.token}`))
      .map((entry) => `  ${path}  ${entry.token}`),
  );
  assert.deepEqual(
    stale,
    [],
    `\nExemptions nothing uses any more — remove them:\n${stale.join("\n")}\n`,
  );
});

test("the two utilities exist and reset themselves under an Arabic-script lang", () => {
  const [globals] = readSourceFiles(["src/app"], ["globals.css"]);
  assert.ok(globals);
  for (const name of ["caps", "eyebrow"]) {
    const block = globals.source.match(new RegExp(`@utility ${name} \\{[\\s\\S]*?\\n\\}`))?.[0];
    assert.ok(block, `@utility ${name} is missing`);
    assert.match(block, /:lang\(fa\)/, `${name} must reset under fa`);
    assert.match(block, /text-transform: none/, `${name} must drop the case`);
  }
});
