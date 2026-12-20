import assert from "node:assert/strict";
import test from "node:test";

/**
 * The two things reading `button-group.tsx` cannot settle.
 *
 * `button-group-join.test.ts` proves the decision — which corner, which axis,
 * which way a separator runs. This proves the assumption the decision rests on:
 * that the rules reach the segments at all.
 *
 * The group joins its children with CSS aimed at `:first-child` and
 * `:last-child` rather than by cloning a class onto each one, and the whole
 * argument for that is a claim about somebody else's library — that a Radix
 * root renders no DOM node, so the trigger's `<button>` *is* the group's direct
 * child and gets joined like any other segment. Three of the eight source
 * blocks put the joined control inside a `<DropdownMenu>` or a `<Select>`, and
 * the catalogue entry's own example does. If that claim were wrong, cloning and
 * CSS would both be wrong, in opposite directions, and nothing in the repo
 * would say so: the group would render, the buttons would work, and the
 * rounding would land on the wrong element.
 *
 * No geometry here and none possible — jsdom lays nothing out, so the corners
 * and the collapsed edges were measured in a browser instead, in both
 * directions and both themes.
 */
import * as React from "react";

import { renderPanel } from "../support/render.tsx";
import { Button } from "../../src/components/ui/button.tsx";
import {
  ButtonGroup,
  ButtonGroupSeparator,
  ButtonGroupText,
} from "../../src/components/ui/button-group.tsx";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../../src/components/ui/dropdown-menu.tsx";

const group = () => document.querySelector<HTMLElement>("[data-slot=button-group]")!;

test("a menu trigger is the group's own direct child, not a wrapper's", () => {
  renderPanel(
    <ButtonGroup label="Actions">
      <Button>Edit</Button>
      <ButtonGroupSeparator />
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button aria-label="More actions">v</Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem>Duplicate</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </ButtonGroup>,
  );

  const children = [...group().children];

  // Three segments, not two-and-a-wrapper. A Radix root that rendered a `<div>`
  // of its own would make the trigger a *grandchild*, and `:last-child` would
  // then round that div while the button inside it stayed square.
  assert.equal(children.length, 3);
  assert.equal(children[0].tagName, "BUTTON");
  assert.equal(children[1].getAttribute("data-slot"), "button-group-separator");
  assert.equal(children[2].tagName, "BUTTON");
  assert.equal(children[2].getAttribute("aria-label"), "More actions");
});

test("the group is a named group, and each segment keeps its own tab stop", () => {
  renderPanel(
    <ButtonGroup label="Record actions">
      <Button aria-label="Edit">a</Button>
      <Button aria-label="Copy">b</Button>
      <Button aria-label="Delete">c</Button>
    </ButtonGroup>,
  );

  assert.equal(group().getAttribute("role"), "group");
  assert.equal(group().getAttribute("aria-label"), "Record actions");

  /**
   * The difference from its two neighbours, asserted rather than described.
   *
   * `ToggleGroup` and `Toolbar` are each **one** tab stop with the arrow keys
   * moving inside, and both write `tabindex="-1"` onto every item to get there.
   * This does not: the segments are unrelated controls that happen to be drawn
   * together, and taking them out of the tab order would hide two of the three
   * from anybody driving from the keyboard. A future edit that "made it
   * consistent" with the other two would be this failure.
   */
  for (const button of group().querySelectorAll("button")) {
    assert.equal(button.getAttribute("tabindex"), null);
  }
});

test("aria-orientation is not set, because a group does not take one", () => {
  renderPanel(
    <ButtonGroup label="Actions" orientation="vertical">
      <Button>a</Button>
      <Button>b</Button>
    </ButtonGroup>,
  );

  // An earlier issue was `aria-required` applied to roles that do not allow it. This is the
  // same mistake waiting to be made: `role="group"` supports no
  // `aria-orientation`, so the fact is carried as data instead — real, readable
  // by CSS and by a test, and claiming nothing to a screen reader.
  assert.equal(group().getAttribute("aria-orientation"), null);
  assert.equal(group().getAttribute("data-orientation"), "vertical");
});

test("a text segment is not a control, and says nothing it was not asked to", () => {
  renderPanel(
    <ButtonGroup label="Amount">
      <ButtonGroupText>$</ButtonGroupText>
      <Button>1,499.00</Button>
    </ButtonGroup>,
  );

  const text = document.querySelector<HTMLElement>("[data-slot=button-group-text]")!;
  assert.equal(text.tagName, "DIV");
  assert.equal(text.getAttribute("role"), null);
  assert.equal(text.querySelector("button"), null);
});

test("a text segment can be a live region when it is asked to be one", () => {
  renderPanel(
    <ButtonGroup label="Followers">
      <Button>Follow</Button>
      <ButtonGroupText asStatus>2,418</ButtonGroupText>
    </ButtonGroup>,
  );

  assert.equal(
    document.querySelector("[data-slot=button-group-text]")!.getAttribute("role"),
    "status",
  );
});

test("a separator runs across the group, whichever way the group runs", () => {
  // The flip is decided in `button-group-join.ts` and tested there; what this
  // holds is that the group actually hands it over. `Separator` and the group
  // both call their long axis `orientation`, so passing the group's own through
  // unchanged is a one-word mistake that renders a rule along the row instead
  // of across it.
  for (const [groupAxis, ruleAxis] of [
    ["horizontal", "vertical"],
    ["vertical", "horizontal"],
  ] as const) {
    const view = renderPanel(
      <ButtonGroup label="Actions" orientation={groupAxis}>
        <Button>a</Button>
        <ButtonGroupSeparator />
        <Button>b</Button>
      </ButtonGroup>,
    );

    assert.equal(
      document
        .querySelector("[data-slot=button-group-separator]")!
        .getAttribute("data-orientation"),
      ruleAxis,
    );
    view.unmount();
  }
});
