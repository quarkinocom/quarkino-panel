import assert from "node:assert/strict";
import test from "node:test";

/**
 * The three decisions an earlier issue put into the bubble, held where jsdom can hold them.
 *
 * Which edge it opens on is not here — that is `logical-side.test.ts` and, for
 * the wiring, the browser, because jsdom lays nothing out and a positioner
 * asked where it ended up in one would answer for both directions at once.
 * What *is* here is everything about the surface that is decided before any
 * layout happens: which fill goes with which ink, whether the arrow was
 * brought along, and whether anything in the bubble is painted at partial
 * opacity.
 *
 * The last one is a regression guard rather than a style preference. The
 * source this was ported from dimmed its body copy with `text-background/80`,
 * which reads at about 15:1 on the neutral fill and lands near 3.5 on
 * `--color-on-danger` — under AA, on the one tone whose job is to be taken
 * seriously. A gate cannot see it: axe walks the page as loaded and the bubble
 * is shut, and the visual suite photographs a closed trigger. So the rule that
 * nothing in here fades is asserted where it was decided.
 */
import * as React from "react";

import { renderPanel } from "../support/render.tsx";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  type TooltipTone,
} from "../../src/components/ui/tooltip.tsx";

/** One open bubble, and the elements it is made of. */
function openBubble(content: React.ReactNode) {
  const { layerRoot } = renderPanel(
    <Tooltip defaultOpen>
      <TooltipTrigger>Trigger</TooltipTrigger>
      {content}
    </Tooltip>,
  );
  const bubble = layerRoot.querySelector<HTMLElement>('[role="tooltip"]');
  assert.ok(bubble, "the tooltip did not reach the layer root");
  return { bubble, layerRoot };
}

/**
 * The pairing, per tone.
 *
 * `--color-on-*` rather than white, and it is not a preference: `globals.css`
 * measured that no step of any status family carries both white and near-black,
 * and white on `--color-warning` is 2.34:1. A tone that took the fill and left
 * the ink behind would be a contrast failure nothing in this repo could see.
 */
const PAIRS: Record<TooltipTone, { fill: string; ink: string; arrow: string }> = {
  neutral: { fill: "bg-foreground", ink: "text-surface", arrow: "fill-foreground" },
  warning: { fill: "bg-warning", ink: "text-on-warning", arrow: "fill-warning" },
  danger: { fill: "bg-danger", ink: "text-on-danger", arrow: "fill-danger" },
};

for (const [tone, { fill, ink, arrow }] of Object.entries(PAIRS) as [
  TooltipTone,
  { fill: string; ink: string; arrow: string },
][]) {
  test(`the ${tone} fill brings its own ink and its own arrow`, () => {
    const { bubble } = openBubble(<TooltipContent tone={tone}>Hint</TooltipContent>);

    const classes = bubble.className.split(/\s+/);
    assert.ok(classes.includes(fill), `${tone} lost ${fill}: ${bubble.className}`);
    assert.ok(classes.includes(ink), `${tone} lost ${ink}: ${bubble.className}`);

    // The arrow is the half every source block forgets — the one this was
    // ported from reached it with `[&>*:last-child]:fill-destructive!`, a guess
    // about Radix's child order enforced with `!important`. It is ours, so it
    // takes the fill directly, and it has to move with it.
    const svg = bubble.querySelector("svg");
    assert.ok(svg, `${tone} drew no arrow`);
    assert.ok(
      svg.getAttribute("class")?.split(/\s+/).includes(arrow),
      `${tone} painted its arrow ${svg.getAttribute("class")}, not ${arrow}`,
    );
  });
}

test("nothing in the bubble is painted at partial opacity", () => {
  for (const tone of Object.keys(PAIRS) as TooltipTone[]) {
    const { bubble } = openBubble(
      <TooltipContent tone={tone} title="Before you archive" icon={<span>!</span>}>
        Archiving hides the record from every list.
      </TooltipContent>,
    );
    for (const node of [bubble, ...bubble.querySelectorAll<HTMLElement>("*")]) {
      const className =
        typeof node.className === "string" ? node.className : node.getAttribute("class") || "";
      // Both spellings: the alpha suffix a colour utility takes, and the
      // standalone utility. Either one is the defect, and either one is
      // invisible to every gate in this repository.
      assert.doesNotMatch(
        className,
        /(?:^|\s)(?:opacity-\d|(?:text|bg|border|fill)-[\w-]+\/\d)/,
        `${tone} fades something in the bubble: ${className}`,
      );
    }
  }
});

test("a title is a second line, not a replacement for the first", () => {
  // The layout switch is the presence of `title`, so the failure worth
  // catching is the one where the heading arrives and the sentence does not.
  const { bubble } = openBubble(
    <TooltipContent title="Before you archive">Archiving hides the record.</TooltipContent>,
  );
  assert.match(bubble.textContent ?? "", /Before you archive/);
  assert.match(bubble.textContent ?? "", /Archiving hides the record\./);
  assert.equal(bubble.querySelectorAll("p").length, 2);
});

test("without a title the bubble is the sentence and nothing else", () => {
  const { bubble } = openBubble(<TooltipContent>Archive</TooltipContent>);
  assert.equal(bubble.querySelectorAll("p").length, 0);
  assert.match(bubble.textContent ?? "", /Archive/);
});
