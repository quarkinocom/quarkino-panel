import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

import { renderPanel } from "../support/render.tsx";

/**
 * `appearance` is one prop on the root that four elements read, and the reason
 * it is not four props is that three of four is a visible defect — a card whose
 * root does not collapse the borders draws two hairlines between neighbours,
 * and one whose panel does not inset sits its text flush against the border.
 *
 * So what is asserted is the *reach*, not any one class: that setting it once
 * changes all four, and that leaving it alone changes none of them.
 */
const tree = (appearance?: "flush" | "card") =>
  renderPanel(
    <Accordion type="single" collapsible defaultValue="a" appearance={appearance}>
      <AccordionItem value="a">
        <AccordionTrigger>Overview</AccordionTrigger>
        <AccordionContent>Body</AccordionContent>
      </AccordionItem>
    </Accordion>,
  ).container;

const parts = (container: Element) => {
  // By its Radix attribute rather than by position: `renderPanel` wraps the
  // tree in the panel's providers, so the first child is not the root.
  const root = container.querySelector("[data-orientation]");
  assert.ok(root, "the accordion root is in the tree");
  return {
    root: root.getAttribute("class") ?? "",
    item: root.querySelector("[data-state]")?.getAttribute("class") ?? "",
    trigger: root.querySelector("button")?.getAttribute("class") ?? "",
    panel:
      root
        .querySelector("button")
        ?.closest("h3")
        ?.nextElementSibling?.firstElementChild?.getAttribute("class") ?? "",
  };
};

test("`card` reaches all four parts from one prop on the root", () => {
  const card = parts(tree("card"));
  assert.ok(card.root.includes("-space-y-px"), "the root collapses the borders between items");
  assert.ok(/(^|\s)border(\s|$)/.test(card.item), "the item carries a full border");
  assert.ok(card.item.includes("first:rounded-t-control"), "and rounds its end of the stack");
  assert.ok(card.trigger.includes("px-4"), "the trigger insets, because a box has padding");
  assert.ok(card.panel.includes("px-4"), "and so does the panel");
});

test("the default is what shipped before, on all four", () => {
  const flush = parts(tree());
  assert.equal(flush.root.includes("-space-y-px"), false);
  assert.ok(flush.item.includes("border-b"), "a rule under each item, not a box around it");
  assert.equal(flush.trigger.includes("px-4"), false);
  assert.equal(flush.panel.includes("px-4"), false);
  // And the explicit spelling of the default is the default.
  assert.deepEqual(parts(tree("flush")), flush);
});
