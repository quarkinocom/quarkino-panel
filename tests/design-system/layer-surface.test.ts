/**
 * The floating-panel ground, and the gate that stops it being written a sixth
 * time.
 *
 * Five surfaces drew it by hand, and each of them learned the same height
 * cap separately — four commits, four rediscoveries of one defect. The rule
 * here is narrow on purpose, because the wide version cries wolf: `z-overlay`
 * alone is worn by a tour scrim, a highlight ring and a drag overlay, none of
 * which is a panel.
 */
import test from "node:test";
import assert from "node:assert/strict";

import { readdirSync, readFileSync } from "node:fs";

import { repoRoot } from "../support/files.ts";

const UI = `${repoRoot}/src/components/ui`;

const sources = new Map<string, string>();
for (const file of readdirSync(UI)) {
  if (file.endsWith(".tsx")) sources.set(file, readFileSync(`${UI}/${file}`, "utf8"));
}
if (sources.size === 0) {
  throw new Error(`No components found in ${UI}. This check is reading nothing.`);
}

/** The five that draw a floating panel, named rather than inferred. */
const PANELS = ["menu-parts.tsx", "popover.tsx", "hover-card.tsx", "select.tsx", "combobox.tsx"];

test("every floating panel reads the one ground", () => {
  for (const file of PANELS) {
    const source = sources.get(file);
    assert.ok(source, `${file} is gone — this list is stale, not passing`);
    assert.match(source, /\bLAYER_SURFACE\b/, `${file} draws a floating panel without it`);
  }
});

test("nothing paints the panel ground inline", () => {
  // `bg-surface` and `shadow-theme-lg` together, on an element that is also on
  // the overlay layer: that combination is the panel and nothing else here is.
  const offenders = [...sources]
    .filter(([, source]) =>
      [...source.matchAll(/"([^"]*z-overlay[^"]*)"/g)].some(
        (m) => m[1].includes("bg-surface") && m[1].includes("shadow-theme-lg"),
      ),
    )
    .map(([file]) => file);

  assert.deepEqual(
    offenders,
    [],
    `${offenders.join(", ")} paints the floating-panel ground by hand.\n\n` +
      `It is LAYER_SURFACE in layer-surface.ts. Five surfaces had their own copy\n` +
      `before, and each one learned the viewport cap separately.`,
  );
});

test("Tooltip stays out of it", () => {
  // Locked deliberately: it is an inverted bubble read *against* the interface,
  // not a panel read as part of it. A future tidy-up that folds it in should
  // have to delete this test and say why.
  const tooltip = sources.get("tooltip.tsx");
  assert.ok(tooltip);
  assert.doesNotMatch(tooltip, /\bLAYER_SURFACE\b/);
  assert.match(tooltip, /bg-foreground/, "the bubble is inverted; that is the whole distinction");
});
