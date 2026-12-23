/**
 * A status that changes in place is seen changing, and heard only once.
 *
 * jsdom runs no animation, so the fade's length and the width it holds are
 * measured in a browser; what is held here is the part that decides both —
 * which words are in the tree, which of them a screen reader can reach, and
 * that the first render is not treated as a change.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { fireEvent } from "@testing-library/react";

import { renderPanel } from "../support/render.tsx";
import { StatusChip } from "../../src/components/ui/status-chip.tsx";

test("the first render is not a change", () => {
  const { container } = renderPanel(
    <StatusChip tone="progress" animateChanges>
      Building
    </StatusChip>,
  );
  assert.equal(container.querySelector(".animate-chip-in, .animate-chip-out") === null, true);
  assert.equal(container.textContent, "Building");
});

test("a change keeps the old word, hidden, until its fade ends — and nothing is live", () => {
  const { container, rerender } = renderPanel(
    <StatusChip tone="progress" animateChanges>
      Building
    </StatusChip>,
  );
  rerender(
    <StatusChip tone="success" animateChanges>
      Running
    </StatusChip>,
  );
  const leaving = container.querySelector(".animate-chip-out") as HTMLElement;
  assert.ok(leaving, "the old word is still drawn while it fades");
  assert.equal(leaving.getAttribute("aria-hidden"), "true");
  assert.equal(leaving.textContent, "Building");
  // It keeps its own ink, not the new tone's.
  assert.ok(leaving.classList.contains("text-primary-strong"));
  assert.equal(container.querySelector(".animate-chip-in")?.textContent, "Running");
  assert.equal(container.querySelector("[aria-live], [role=status], [role=alert]") === null, true);

  // Both names: jsdom has no `AnimationEvent`, so React listens for the
  // WebKit-prefixed one there, and for the plain one in a browser.
  fireEvent.animationEnd(leaving);
  fireEvent(leaving, new Event("webkitAnimationEnd", { bubbles: true }));
  // Compared as a boolean: a failed comparison against an element makes node
  // print the element, and a jsdom node prints for ever.
  assert.equal(container.querySelector(".animate-chip-out") === null, true);
  assert.equal(container.textContent, "Running");
});

test("without animateChanges the chip swaps in one render, as it always has", () => {
  const { container, rerender } = renderPanel(<StatusChip tone="progress">Building</StatusChip>);
  rerender(<StatusChip tone="success">Running</StatusChip>);
  assert.equal(container.textContent, "Running");
  // Neither the leaving word nor the grid the two would have shared.
  assert.equal(container.querySelector(".animate-chip-in, .animate-chip-out") === null, true);
  assert.equal(container.querySelector(".inline-grid") === null, true);
});

test("a phrase that wraps is not cut short, and a word still is", () => {
  const { getByText } = renderPanel(
    <>
      <StatusChip tone="neutral" wrap>
        Above 0: the database is newer than the code
      </StatusChip>
      <StatusChip tone="neutral">Paused</StatusChip>
    </>,
  );
  const phrase = getByText("Above 0: the database is newer than the code");
  assert.doesNotMatch(phrase.className, /truncate/);
  assert.match(phrase.parentElement!.className, /whitespace-normal/);
  assert.match(getByText("Paused").className, /truncate/);
});
