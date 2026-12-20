import assert from "node:assert/strict";
import test from "node:test";

/**
 * The two halves of `adornment`, which fail silently and fail apart.
 *
 * There is no split-out module here the way `popover-labelling.ts` or
 * `status-readout-side.ts` are split out, and the reason is that the half which
 * can be wrong in this component is *structural* rather than arithmetic — it is
 * about which element a node ends up inside, which is exactly what jsdom can
 * hold. Geometry is the thing that has to leave a component to be testable, and
 * the geometry here (the trigger clipping a long value) was measured in a
 * browser instead, because jsdom lays nothing out.
 *
 * The two halves pull in opposite directions, which is why both are asserted:
 *
 * - The adornment has to be **inside** `ItemText`, because that is what Radix
 *   portals into the trigger when the item is selected. Put it beside the text
 *   instead and the closed control loses it.
 * - And it has to be **hidden** from the name, because `ItemText` is what the
 *   option's `aria-labelledby` points at. Leave it exposed and an avatar with an
 *   `alt` makes the option announce its label twice — which is what the source
 *   this was ported from actually shipped.
 *
 * Get either one wrong and the component still renders, still passes every
 * gate, and looks right in a screenshot.
 */
import * as React from "react";
import userEvent from "@testing-library/user-event";

import { renderPanel } from "../support/render.tsx";
import { FormField } from "../../src/components/ui/form-field.tsx";
import {
  Select,
  SelectContent,
  SelectDot,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../src/components/ui/select.tsx";

/** A stand-in for the avatar the source put here: a node carrying its own text. */
const ADORNMENT = <span data-testid="adornment">JS</span>;

function open(options: { defaultValue?: string } = {}) {
  return renderPanel(
    <Select defaultValue={options.defaultValue}>
      <SelectTrigger>
        <SelectValue placeholder="Choose one" />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="a" adornment={ADORNMENT}>
          Alpha
        </SelectItem>
        <SelectItem value="b">Bravo</SelectItem>
      </SelectContent>
    </Select>,
  );
}

test("an adornment is not part of what the option is called", async () => {
  const user = userEvent.setup();
  const screen = open();

  await user.click(screen.getByRole("combobox"));

  const option = await screen.findByRole("option", { name: "Alpha" });
  assert.equal(
    option.textContent,
    "JSAlpha",
    "the adornment should still be rendered inside the option",
  );

  // The name is what a screen reader reads, and it must not have grown.
  assert.equal(option.getAttribute("aria-labelledby") === null, false);
  const named = document.getElementById(option.getAttribute("aria-labelledby") as string);
  assert.ok(named, "aria-labelledby must point at an element that exists");
  const hidden = named.querySelector("[aria-hidden='true']");
  assert.ok(hidden, "the adornment wrapper must be hidden from the accessible name");
  assert.equal(hidden.textContent, "JS");
});

test("an option with no adornment gets no empty wrapper", async () => {
  const user = userEvent.setup();
  const screen = open();

  await user.click(screen.getByRole("combobox"));

  const option = await screen.findByRole("option", { name: "Bravo" });
  const named = document.getElementById(option.getAttribute("aria-labelledby") as string);
  assert.ok(named);
  assert.equal(
    named.querySelector("[aria-hidden='true']"),
    null,
    "an absent adornment must render nothing, not an empty hidden span",
  );
});

test("the selected option's adornment reaches the closed trigger", async () => {
  const screen = open({ defaultValue: "a" });

  const trigger = screen.getByRole("combobox");
  assert.equal(trigger.getAttribute("data-state"), "closed");
  assert.match(
    trigger.textContent ?? "",
    /JS/,
    "Radix portals the item's content into the trigger — the adornment has to travel with it",
  );
  assert.match(trigger.textContent ?? "", /Alpha/);
});

test("an unadorned selection leaves nothing behind in the trigger", async () => {
  const screen = open({ defaultValue: "b" });

  const trigger = screen.getByRole("combobox");
  assert.match(trigger.textContent ?? "", /Bravo/);
  assert.equal(
    /JS/.test(trigger.textContent ?? ""),
    false,
    "only the selected option's content belongs in the trigger",
  );
});

test("a keyboard alone can open it, move through it and choose", async () => {
  const user = userEvent.setup();
  const screen = open();

  const trigger = screen.getByRole("combobox");
  trigger.focus();
  assert.equal(document.activeElement, trigger, "the trigger has to be focusable at all");

  // Arrow-opening is the path a pointer never takes, and it is the one that
  // matters here: the adornment travels through the same portal either way,
  // but nothing else in this file proves the control is reachable without a
  // mouse. The sources it was ported from were all written for one.
  await user.keyboard("{ArrowDown}");
  const listbox = await screen.findByRole("listbox");
  assert.ok(listbox);

  await user.keyboard("{Enter}");

  assert.equal(screen.queryByRole("listbox"), null, "choosing closes the list");
  assert.equal(document.activeElement, trigger, "and hands focus back to the trigger");
  assert.match(trigger.textContent ?? "", /Alpha|Bravo/);
});

test("the dot is hidden on its own, not only when an item wraps it", () => {
  const screen = renderPanel(<SelectDot tone="success" data-testid="dot" />);
  const dot = screen.getByTestId("dot");
  assert.equal(dot.getAttribute("aria-hidden"), "true");
  // The tone is a token, not a colour. A palette step here would re-brand to
  // nothing, and `check-brand-palette` reads .ts as well as .tsx precisely so
  // this cannot be smuggled in through the variant map.
  assert.match(dot.className, /bg-success/);
});

test("a required Select announces from the trigger's own role, once", () => {
  // The trigger used to take `aria-required` from the hook's no-role
  // default, which was legal only because Radix happens to hard-code
  // `role="combobox"` on this button, a role the attribute is defined for.
  // Declaring the role makes the association deliberate; this locks the
  // outcome so neither side can drift — the attribute on the element with the
  // role, and no described note beside it, because saying it twice is noise.
  const screen = renderPanel(
    <FormField label="Choice" required>
      <Select>
        <SelectTrigger>
          <SelectValue placeholder="Choose one" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="a">Alpha</SelectItem>
        </SelectContent>
      </Select>
    </FormField>,
  );

  const trigger = screen.getByRole("combobox");
  assert.equal(trigger.getAttribute("aria-required"), "true");
  const notes = (trigger.getAttribute("aria-describedby") ?? "")
    .split(/\s+/)
    .filter(Boolean)
    .map((id) => document.getElementById(id)?.textContent ?? "")
    .join(" ");
  assert.doesNotMatch(notes, /required/i, "the attribute and the note must never both announce");
});
