import assert from "node:assert/strict";
import test from "node:test";

/**
 * What a `Separator` says out loud, which is the half of it that is not a line.
 *
 * ARIA gives `role="separator"` presentational children when it is not
 * focusable, so a label placed inside the rule is silent for exactly the case
 * that asked for the division to mean something. That is why a labelled
 * separator here is two decorative rules with the content between them rather
 * than content inside one rule — and it is a structure nothing in the rendered
 * pixels would ever show as wrong.
 *
 * The geometry lives in `separator-parts.test.ts`. jsdom lays nothing out, so
 * nothing here asks how wide anything came out.
 */
import * as React from "react";

import { renderPanel } from "../support/render.tsx";
import { Separator } from "../../src/components/ui/separator.tsx";

test("a bare rule is one element, and it is the Radix root the caller styles", () => {
  // The property being protected is that nothing already using this moves: the
  // wrapper appears only when there is content to wrap.
  const view = renderPanel(<Separator className="my-marker" />);
  const marked = view.container.querySelectorAll(".my-marker");
  assert.equal(marked.length, 1);
  assert.equal(marked[0].getAttribute("data-orientation"), "horizontal");
  // One element and no wrapper around it: the whole point of the bare branch.
  assert.equal(marked[0].childElementCount, 0);
  view.unmount();
});

test("a bare rule that carries meaning is announced, and one that does not is not", () => {
  const decorative = renderPanel(<Separator />);
  assert.equal(decorative.container.querySelector("[role='separator']"), null);
  decorative.unmount();

  const meaningful = renderPanel(<Separator decorative={false} />);
  assert.ok(meaningful.container.querySelector("[role='separator']"));
  meaningful.unmount();
});

test("a labelled separator announces its label and none of its rules", () => {
  const view = renderPanel(<Separator decorative={false}>Activity</Separator>);

  // No `role="separator"` anywhere: two of them either side of a label would
  // announce the division twice and the label not at all.
  assert.equal(view.container.querySelectorAll("[role='separator']").length, 0);
  assert.equal(view.container.textContent, "Activity");
  view.unmount();
});

test("aligning content to the start drops the rule before it, not after it", () => {
  // The same claim `separator-parts` holds, checked once through the component
  // so the wiring cannot invert what the decision got right.
  const start = renderPanel(<Separator align="start">Activity</Separator>);
  const rules = start.container.querySelectorAll("[data-orientation]");
  assert.equal(rules.length, 1);
  // The label comes first, so the rule that survived is the one after it.
  assert.equal(rules[0].previousElementSibling?.tagName, "SPAN");
  assert.equal(rules[0].nextElementSibling, null);
  start.unmount();

  const centre = renderPanel(<Separator align="center">Activity</Separator>);
  assert.equal(centre.container.querySelectorAll("[data-orientation]").length, 2);
  centre.unmount();
});

test("the entrance is a class the stylesheet owns, not an inline style", () => {
  // A JavaScript animation writes inline styles frame by frame that the single
  // `prefers-reduced-motion` block in `globals.css` cannot reach. This is the
  // assertion that keeps it in CSS.
  const view = renderPanel(<Separator reveal />);
  const rule = view.container.querySelector("[data-orientation]") as HTMLElement;
  assert.match(rule.className, /animate-separator-reveal-inline/);
  assert.equal(rule.getAttribute("style"), null);
  view.unmount();
});

test("a vertical entrance grows on the vertical axis", () => {
  const view = renderPanel(<Separator orientation="vertical" reveal />);
  assert.match(
    (view.container.querySelector("[data-orientation]") as HTMLElement).className,
    /animate-separator-reveal-block/,
  );
  view.unmount();
});

test("children that are not a string still make it a labelled divider", () => {
  // No `label` prop and no `icon` prop, so a Badge and a glyph go through the
  // one door — and the empty cases stay the bare rule rather than becoming a
  // wrapper with nothing in it.
  const badge = renderPanel(
    <Separator>
      <span data-testid="badge">New</span>
    </Separator>,
  );
  assert.ok(badge.container.querySelector("[data-testid='badge']"));
  assert.equal(badge.container.querySelectorAll("[data-orientation]").length, 2);
  badge.unmount();

  const none = renderPanel(<Separator>{null}</Separator>);
  assert.equal(none.container.querySelectorAll("[data-orientation]").length, 1);
  none.unmount();
});
