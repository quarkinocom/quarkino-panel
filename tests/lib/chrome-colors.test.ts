/**
 * The colours a browser paints around the panel are the panel's own.
 *
 * `theme-color` and the manifest cannot read a custom property, so
 * `src/lib/branding/chrome.ts` writes them out — and a literal that matches
 * the stylesheet today is the thing earlier issues found drifting the day the
 * stylesheet moved. This reads what `globals.css` resolves them to and holds
 * the two together.
 */
import test from "node:test";
import assert from "node:assert/strict";

import { declarationsFor, resolveValue } from "../support/css-tokens.ts";
import { BASE_PRIMARY, CHROME_COLORS } from "../../src/lib/branding/chrome.ts";

test("the browser's bar is the header's surface, in each scheme", () => {
  for (const theme of ["light", "dark"] as const) {
    assert.equal(
      resolveValue("--app-surface", declarationsFor(theme)).toLowerCase(),
      CHROME_COLORS[theme],
      `--app-surface in ${theme} moved; move CHROME_COLORS.${theme} with it`,
    );
  }
});

test("the manifest's fallback accent is the base's primary", () => {
  assert.equal(resolveValue("--app-primary", declarationsFor("light")).toLowerCase(), BASE_PRIMARY);
});
