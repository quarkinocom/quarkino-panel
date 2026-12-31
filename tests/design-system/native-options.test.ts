/** A native select's list is readable in the dark: its ink never sits on the browser's own white. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

test("an option has a ground of its own beside its ink", () => {
  const css = readFileSync(new URL("../../src/app/globals.css", import.meta.url), "utf8");
  const rule = /\n\s*option,\s*optgroup \{([^}]*)\}/.exec(css)?.[1] ?? "";
  assert.match(rule, /background-color: var\(--color-surface-raised\)/);
  assert.match(rule, /color: var\(--color-foreground\)/);
});
