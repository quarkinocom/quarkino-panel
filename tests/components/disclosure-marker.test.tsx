import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";

import { Collapsible, CollapsibleTrigger } from "@/components/ui/collapsible";
import { DisclosureMarker } from "@/components/ui/disclosure-parts";

import { renderPanel } from "../support/render.tsx";

/**
 * The marker is a pure function of the DOM it stands in, and that is the whole
 * design: it reads `data-state` off an ancestor rather than taking a prop, so
 * three call sites stopped keeping a second copy of `open`. jsdom does not
 * resolve `[[data-state=open]_&]`, so what is asserted here is the half a
 * browser cannot be asked about cheaply — that the attribute and the selector
 * are pointed at each other, and that the mirror exists.
 */

test("the marker sits inside the element that carries the state", () => {
  const view = renderPanel(
    <Collapsible defaultOpen>
      <CollapsibleTrigger appearance="row">Advanced</CollapsibleTrigger>
    </Collapsible>,
  );

  const trigger = view.container.querySelector("button");
  assert.ok(trigger, "the trigger is a button");
  assert.equal(trigger.getAttribute("data-state"), "open");

  const marker = trigger.querySelector("svg");
  assert.ok(marker, "the marker is a descendant of the trigger, or the selector cannot match");
  assert.equal(marker.getAttribute("aria-hidden"), "true");
});

test("`row` draws a marker, `bare` does not, and `none` overrides either", () => {
  // Wrapped, because a Radix trigger reads its root's context and throws
  // without one — which is itself the reason this primitive is worth using.
  const markers = (node: React.ReactElement) =>
    renderPanel(<Collapsible>{node}</Collapsible>).container.querySelectorAll("svg").length;

  assert.equal(markers(<CollapsibleTrigger appearance="row">x</CollapsibleTrigger>), 1);
  assert.equal(markers(<CollapsibleTrigger>x</CollapsibleTrigger>), 0);
  assert.equal(
    markers(
      <CollapsibleTrigger appearance="row" marker="none">
        x
      </CollapsibleTrigger>,
    ),
    0,
  );
  // A `bare` trigger may still ask for one: the default is per appearance, not
  // a rule about which appearances may have a glyph.
  assert.equal(markers(<CollapsibleTrigger marker="inline">x</CollapsibleTrigger>), 1);
});

test("the inline axis mirrors and the block axis does not", () => {
  const classOf = (node: React.ReactElement) =>
    renderPanel(node).container.querySelector("svg")?.getAttribute("class") ?? "";

  const inline = classOf(<DisclosureMarker axis="inline" />);
  // Both halves, because a mirror that exists in only one direction is the
  // defect this module was extracted to stop: of the two `inline` markers in
  // the repo before it, one mirrored and one did not.
  assert.ok(inline.includes("-rotate-90"), "shut, it points the way the text runs");
  assert.ok(
    inline.includes("rtl:rotate-90"),
    "and the other way where the text runs the other way",
  );

  const block = classOf(<DisclosureMarker />);
  assert.ok(block.includes("rotate-180"), "a half turn");
  assert.ok(
    !block.includes("rtl:"),
    "and no mirror at all — up and down are the same in both directions, which is why this is the default",
  );
});

test("`plus` turns into a cross rather than swapping to a minus", () => {
  const view = renderPanel(<DisclosureMarker kind="plus" />);
  const glyphs = view.container.querySelectorAll("svg");
  // One glyph, not two crossfading: what the source blocks drew was a `Plus`
  // and a `Minus` stacked, each fading the other out.
  assert.equal(glyphs.length, 1);
  const cls = glyphs[0].getAttribute("class") ?? "";
  assert.ok(cls.includes("lucide-plus"), "it is a plus");
  assert.ok(cls.includes("[[data-state=open]_&]:rotate-45"), "and it turns 45° into a cross");
  assert.ok(!cls.includes("rtl:"), "a cross has no reading direction");
});
