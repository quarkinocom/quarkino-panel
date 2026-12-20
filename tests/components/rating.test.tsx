/**
 * What `rating-scale.ts` cannot be asked: which element carries the state, and
 * whether the binding refuses what `aria-readonly` only announces.
 *
 * jsdom lays nothing out, so nothing here looks at a fill or a target size —
 * `rating-scale.test.ts` and `hit-slop.test.ts` hold those. These are the
 * questions that are about the DOM rather than about arithmetic.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { renderPanel } from "../support/render.tsx";
import { FormField } from "../../src/components/ui/form-field.tsx";
import { Rating } from "../../src/components/ui/rating.tsx";

test("it is a radio group of the marks, each named by its position", () => {
  renderPanel(<Rating aria-label="Score" max={5} />);

  const group = screen.getByRole("radiogroup", { name: "Score" });
  assert.ok(group);
  const marks = screen.getAllByRole("radio");
  assert.equal(marks.length, 5, "five stars, and no sixth for a zero");
  // Named, so a screen reader landing on one is told where on the scale it is
  // — the source's `${index} out of ${max}` in English, through the messages.
  assert.match(marks[0].getAttribute("aria-label") ?? "", /1/);
  assert.match(marks[4].getAttribute("aria-label") ?? "", /5/);
});

test("a scale offers zero as a mark and the star treatment does not", () => {
  const { unmount } = renderPanel(<Rating aria-label="Score" shape="scale" max={10} />);
  assert.equal(screen.getAllByRole("radio").length, 11);
  unmount();

  renderPanel(<Rating aria-label="Score" shape="star" max={10} />);
  assert.equal(screen.getAllByRole("radio").length, 10);
});

test("choosing a mark reports the number, not the string Radix stores", () => {
  const chosen: number[] = [];
  renderPanel(<Rating aria-label="Score" max={5} onValueChange={(value) => chosen.push(value)} />);

  return userEvent.click(screen.getAllByRole("radio")[2]).then(() => {
    assert.deepEqual(chosen, [3]);
    // And it is checked afterwards, which is what a cumulative fill is read
    // from — the third mark, not the first three.
    const checked = screen
      .getAllByRole("radio")
      .filter((mark) => mark.getAttribute("aria-checked") === "true");
    assert.equal(checked.length, 1);
    assert.equal(
      checked[0].getAttribute("aria-label"),
      screen.getAllByRole("radio")[2].getAttribute("aria-label"),
    );
  });
});

test("a read-only rating announces the state, keeps its tab stops, and refuses the change", () => {
  const chosen: number[] = [];
  renderPanel(
    <FormField label="Score" readOnly>
      <Rating max={5} defaultValue={4} onValueChange={(value) => chosen.push(value)} />
    </FormField>,
  );

  const group = screen.getByRole("radiogroup");
  // `radiogroup` is one of the roles ARIA defines the attribute on, so the
  // state is announced from the element that carries the role rather than
  // travelling as a described note.
  assert.equal(group.getAttribute("aria-readonly"), "true");
  // Every mark is still reachable — a read-only value is one somebody reads,
  // and taking it out of the tab order is how you stop them reading it.
  const marks = screen.getAllByRole("radio");
  assert.equal(marks.length, 5);
  assert.equal(
    marks.some((mark) => mark.hasAttribute("disabled")),
    false,
  );

  return userEvent.click(marks[0]).then(() => {
    // ARIA announces and never refuses; the binding is what refuses.
    assert.deepEqual(chosen, [], "a read-only rating reported a change");
    assert.equal(
      screen.getAllByRole("radio")[3].getAttribute("aria-checked"),
      "true",
      "the original score moved",
    );
  });
});

test("a required rating carries aria-required on the group itself", () => {
  renderPanel(
    <FormField label="Score" required>
      <Rating max={5} />
    </FormField>,
  );
  // Unlike `Slider`, which presents `slider` and has no legal element for it,
  // `radiogroup` takes the attribute — so it lands on the role, not on a note.
  assert.equal(screen.getByRole("radiogroup").getAttribute("aria-required"), "true");
});

test("an invalid rating announces the message from the group", () => {
  renderPanel(
    <FormField label="Score" error="Pick a score">
      <Rating max={5} />
    </FormField>,
  );
  const group = screen.getByRole("radiogroup");
  assert.equal(group.getAttribute("aria-invalid"), "true");
  const described = (group.getAttribute("aria-describedby") ?? "")
    .split(/\s+/)
    .filter(Boolean)
    .map((id) => document.getElementById(id)?.textContent ?? "")
    .join(" ");
  assert.match(described, /Pick a score/);
});

test("a value that is not one of the marks selects nothing rather than snapping", () => {
  renderPanel(<Rating aria-label="Score" max={5} value={7} />);
  const checked = screen
    .getAllByRole("radio")
    .filter((mark) => mark.getAttribute("aria-checked") === "true");
  assert.equal(checked.length, 0, "an off-scale value was drawn as a rating nobody gave");
});

test("the face treatment writes the word its glyph cannot say, and hides it from the reader", () => {
  renderPanel(<Rating aria-label="Score" shape="face" max={5} defaultValue={5} />);
  // The mark's own accessible name already carries the word, so the readout is
  // `aria-hidden` — a live region here would say it a second time over the
  // first.
  const readout = document.querySelector("[aria-hidden='true'].min-h-5");
  assert.ok(readout, "the face treatment drew no readout");
  assert.equal(readout?.textContent?.trim().length ? true : false, true);
});
