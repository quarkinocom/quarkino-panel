import assert from "node:assert/strict";
import test from "node:test";

import { fireEvent } from "@testing-library/react";
import * as React from "react";

import { NumberInput } from "../../src/components/ui/number-input.tsx";
import { renderPanel } from "../support/render.tsx";

/** The unit, the figure in words, the presets, and a bound said in words. */

/** A compact Persian figure holds its unit to the number with a no-break space. */
const NBSP = String.fromCharCode(0xa0);

function Amount(props: { initial: number | null; min?: number; seen?: (number | null)[] }) {
  const [value, setValue] = React.useState(props.initial);
  return (
    <NumberInput
      aria-label="Amount"
      value={value}
      onChange={(next) => {
        props.seen?.push(next);
        setValue(next);
      }}
      unit="تومان"
      words
      presets={[100_000, 1_000_000]}
      min={props.min}
      controls={false}
    />
  );
}

const described = (input: HTMLElement) =>
  (input.getAttribute("aria-describedby") ?? "")
    .split(" ")
    .map((id) => document.getElementById(id)?.textContent);

test("the words line reads the figure and its unit, and is in the description", () => {
  const view = renderPanel(<Amount initial={12_500_000} />, { locale: "fa" });
  const input = view.getByRole("textbox");
  const said = described(input);
  assert.ok(said.includes("تومان"), "the unit is not announced");
  assert.ok(
    said.includes("دوازده میلیون و پانصد هزار تومان"),
    `the words are not in the description: ${said.join(" | ")}`,
  );
  view.unmount();
});

test("the words are drawn once, as the field's description", () => {
  const view = renderPanel(<Amount initial={null} />, { locale: "en" });
  const input = view.getByRole("textbox");
  fireEvent.change(input, { target: { value: "2500" } });
  const words = "two thousand five hundred تومان";
  assert.ok(described(input).includes(words));
  // Not a second, screen-reader-only copy beside it: read twice, copied twice.
  const copies = [...view.container.querySelectorAll("*")].filter(
    (node) => node.children.length === 0 && node.textContent === words,
  );
  assert.equal(copies.length, 1);
  view.unmount();
});

test("a floor the value has left is said in words, once editing stops", () => {
  const view = renderPanel(<Amount initial={null} min={100_000} />, { locale: "fa" });
  const input = view.getByRole("textbox");
  fireEvent.change(input, { target: { value: "۵۰" } });
  assert.equal(input.getAttribute("aria-invalid"), null, "wrong while still typing");
  fireEvent.blur(input);
  assert.equal(input.getAttribute("aria-invalid"), "true");
  assert.ok(described(input).includes("دست‌کم صد هزار تومان."));
  view.unmount();
});

test("a preset is a compact figure, pressed when it is the value", () => {
  const seen: (number | null)[] = [];
  const view = renderPanel(<Amount initial={100_000} seen={seen} />, { locale: "fa" });
  const chips = [...view.container.querySelectorAll('[role="group"] button')];
  assert.deepEqual(
    chips.map((chip) => [chip.textContent, chip.getAttribute("aria-pressed")]),
    [
      [`۱۰۰${NBSP}هزار`, "true"],
      [`۱${NBSP}میلیون`, "false"],
    ],
  );
  fireEvent.click(chips[1]!);
  assert.deepEqual(seen, [1_000_000]);
  view.unmount();
});

test("a field groups from five digits, where a figure on the page groups from four", () => {
  const view = renderPanel(<Amount initial={1234} />);
  assert.equal((view.getByRole("textbox") as HTMLInputElement).value, "1234");
  view.unmount();
  const longer = renderPanel(<Amount initial={12_345} />);
  assert.equal((longer.getByRole("textbox") as HTMLInputElement).value, "12,345");
});
