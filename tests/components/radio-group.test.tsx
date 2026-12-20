import assert from "node:assert/strict";
import test from "node:test";

/**
 * What `radio-group.tsx` claims about its card, and what a reader cannot check
 * by looking at it.
 *
 * Nothing here asserts a pixel — jsdom lays nothing out and loads no Tailwind,
 * so which of two surfaces is tinted is a browser's question and is answered by
 * `e2e/visual.spec.ts` and by opening the page. What is left is the part the
 * card's whole design turns on: it is a radio, it says so, and its content is
 * what names it.
 */
import * as React from "react";
import userEvent from "@testing-library/user-event";

import { renderPanel } from "../support/render.tsx";
import { RadioGroup, RadioGroupItem } from "../../src/components/ui/radio-group.tsx";

function Cards({ value }: { value?: string }) {
  return (
    <RadioGroup defaultValue={value} orientation="vertical" aria-label="Tier">
      <RadioGroupItem value="a" appearance="card">
        <span>Alpha</span>
      </RadioGroupItem>
      <RadioGroupItem value="b" appearance="card">
        <span>Bravo</span>
      </RadioGroupItem>
    </RadioGroup>
  );
}

test("a card is a radio, and its content is its accessible name", () => {
  const view = renderPanel(<Cards />);

  // The claim that makes the label wrapper unnecessary — and the one the
  // source this came from breaks, by putting the radio inside a `<label>` that
  // also holds a badge. The content is *inside* the control, so it names it.
  const alpha = view.getByRole("radio", { name: "Alpha" });
  assert.equal(alpha.tagName, "BUTTON");
  assert.equal(alpha.getAttribute("aria-checked"), "false");
  view.unmount();
});

test("a card carries no nested control, so the whole surface is one target", () => {
  const view = renderPanel(<Cards value="a" />);
  const alpha = view.getByRole("radio", { name: "Alpha" });

  // A button inside a button is neither, and it is the failure this
  // appearance exists to make impossible: the card *is* the control, so there
  // must be nothing focusable inside it.
  assert.equal(alpha.querySelectorAll("button, a[href], input, select, textarea").length, 0);
  view.unmount();
});

test("arrow keys move between cards, which is what makes it a group rather than two buttons", async () => {
  const user = userEvent.setup();
  const view = renderPanel(<Cards value="a" />);

  const alpha = view.getByRole("radio", { name: "Alpha" });
  const bravo = view.getByRole("radio", { name: "Bravo" });

  alpha.focus();
  await user.keyboard("{ArrowDown}");

  // Radix's roving tabindex, which a set of hand-rolled cards each carrying
  // their own tab stop would not give — the reason the card is an appearance
  // of this component rather than a component of its own.
  //
  // Focus rather than selection, because jsdom is the wrong instrument for
  // the second half: Radix checks the item its `focus` event lands on, and a
  // detached document does not deliver that reliably. Where the arrow key
  // *lands* is the claim this appearance makes, and it is one jsdom can
  // answer.
  assert.equal(document.activeElement, bravo);
  view.unmount();
});

test("a card and a bare circle answer to the same value", async () => {
  const user = userEvent.setup();
  const seen: string[] = [];
  const view = renderPanel(
    <RadioGroup orientation="vertical" aria-label="Tier" onValueChange={(v) => seen.push(v)}>
      <RadioGroupItem value="a" appearance="card">
        <span>Alpha</span>
      </RadioGroupItem>
      <RadioGroupItem value="b" aria-label="Bravo" />
    </RadioGroup>,
  );

  await user.click(view.getByRole("radio", { name: "Alpha" }));
  await user.click(view.getByRole("radio", { name: "Bravo" }));

  // The appearance is a treatment, not a second control: mixing them in one
  // group has to be a layout decision and nothing more.
  assert.deepEqual(seen, ["a", "b"]);
  view.unmount();
});
