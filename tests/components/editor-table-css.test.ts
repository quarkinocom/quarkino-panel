import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

/**
 * A resizable table in the editor is drawn by the table extension's own view,
 * which leaves out the class it is configured with. Rules hung on that class
 * never matched, so a table being written had no lines. jsdom paints nothing,
 * so the rules themselves are held here.
 */
const css = readFileSync(new URL("../../src/app/globals.css", import.meta.url), "utf8");

test("the editor's table cells are styled by element, not by a class nothing carries", () => {
  assert.match(css, /\.editor-surface td,\s*\.editor-surface th\s*\{[^}]*border:/);
  assert.doesNotMatch(css, /\.editor-table\b/);
});
