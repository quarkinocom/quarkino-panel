import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { contrastRatio, parseHex } from "../../src/lib/branding/contrast.ts";
import { brandingToCss } from "../../src/lib/branding/tokens.ts";
import { parseBranding } from "../../src/lib/branding/validate.ts";

/**
 * `docs/BRANDING-PRESETS.md` states a measurement under every preset. This
 * re-takes each one through the panel's own derivation, so the page cannot
 * keep a figure the code has stopped producing. Read out of the
 * document rather than copied into the test: a second copy of the presets
 * would be a second thing to keep in step.
 */
const doc = readFileSync("docs/BRANDING-PRESETS.md", "utf8");
const presets = [
  ...doc.matchAll(
    /```json\n([\s\S]*?)\n```\n\nmeasured: ink `(#[0-9a-f]{6})`, on primary ([\d.]+):1, on hover `(#[0-9a-f]{6})` ([\d.]+):1/g,
  ),
];

const ratio = (a: string, b: string) => contrastRatio(parseHex(a)!, parseHex(b)!).toFixed(2);

test("the page has its three presets, each with a measurement", () => {
  assert.equal(
    presets.length,
    3,
    "a preset without a measurement line, or a line that no longer parses",
  );
});

for (const [, json, ink, onPrimary, hover, onHover] of presets) {
  const payload = JSON.parse(json!);
  test(`${payload.palette.primary}: the payload survives parsing whole, and measures as written`, () => {
    // Nothing dropped: a field `parseBranding` refuses would be a preset that
    // silently applies less than it says.
    assert.deepEqual(parseBranding(payload), payload);

    const css = brandingToCss(payload);
    const get = (name: string) => css.match(new RegExp(`--${name}:([^;}]+)`))?.[1];
    assert.equal(get("app-on-primary"), ink);
    assert.equal(get("app-primary-hover"), hover);
    assert.equal(ratio(ink!, payload.palette.primary), onPrimary);
    assert.equal(ratio(ink!, hover!), onHover);
    // And the claim the page makes about all three.
    assert.ok(Number(onPrimary) >= 4.5 && Number(onHover) >= 4.5);
  });
}
