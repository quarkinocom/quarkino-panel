import assert from "node:assert/strict";
import test from "node:test";

import { fireEvent } from "@testing-library/react";
import * as React from "react";

import { FormField } from "../../src/components/ui/form-field.tsx";
import { TimePicker } from "../../src/components/ui/time-picker.tsx";
import { ClockProvider } from "../../src/hooks/useNow.tsx";
import { renderPanel } from "../support/render.tsx";

/**
 * The typed mode, the bounds, *Now* and clear. The typed mode's digits
 * arrive through `beforeinput`, which is what a phone's keyboard sends, so
 * that is what these dispatch.
 */
function Controlled(
  props: Omit<React.ComponentProps<typeof TimePicker>, "value" | "onValueChange"> & {
    initial?: string | null;
    seen?: (string | null)[];
  },
) {
  const { initial = null, seen, ...rest } = props;
  const [value, setValue] = React.useState<string | null>(initial);
  return (
    <ClockProvider now={Date.UTC(2026, 8, 22, 14, 32)}>
      <FormField label="Starts">
        <TimePicker
          {...rest}
          value={value}
          onValueChange={(next) => {
            seen?.push(next);
            setValue(next);
          }}
        />
      </FormField>
    </ClockProvider>
  );
}

const segment = (container: HTMLElement, name: string) =>
  container.querySelector<HTMLElement>(`[data-segment="${name}"]`)!;
// jsdom's own, from the window: the test process has no global `InputEvent`.
const beforeInput = (node: HTMLElement, init: InputEventInit) =>
  node.dispatchEvent(
    new (node.ownerDocument.defaultView as Window & typeof globalThis).InputEvent("beforeinput", {
      bubbles: true,
      cancelable: true,
      ...init,
    }),
  );
const typeInto = (node: HTMLElement, data: string) =>
  beforeInput(node, { data, inputType: "insertText" });

test("the typed mode takes Persian digits, draws them, and moves on by itself", () => {
  const seen: (string | null)[] = [];
  const view = renderPanel(<Controlled mode="input" seen={seen} />, { locale: "fa" });
  const hour = segment(view.container, "hour");
  hour.focus();
  typeInto(hour, "۱");
  typeInto(document.activeElement as HTMLElement, "۴");
  assert.equal(document.activeElement, segment(view.container, "minute"), "did not move on");
  typeInto(document.activeElement as HTMLElement, "3");
  typeInto(document.activeElement as HTMLElement, "٠");
  assert.deepEqual(seen, ["14:30"]);
  assert.equal(segment(view.container, "hour").textContent, "۱۴");
  assert.equal(segment(view.container, "minute").textContent, "۳۰");
  view.unmount();
});

test("the segments are named by the field and their unit, and step with the arrows", () => {
  const view = renderPanel(<Controlled mode="input" initial="23:55" />, { locale: "en" });
  const minute = segment(view.container, "minute");
  const names = (minute.getAttribute("aria-labelledby") ?? "")
    .split(" ")
    .map((id) => document.getElementById(id)?.textContent);
  assert.deepEqual(names, ["Starts", "Minutes"]);
  assert.equal(minute.getAttribute("role"), "spinbutton");
  assert.equal(minute.getAttribute("inputmode"), "numeric", "a phone would open no keyboard");

  minute.focus();
  fireEvent.keyDown(minute, { key: "ArrowUp" });
  assert.equal(minute.getAttribute("aria-valuenow"), "56");
  fireEvent.keyDown(minute, { key: "End" });
  fireEvent.keyDown(minute, { key: "ArrowUp" });
  assert.equal(minute.getAttribute("aria-valuenow"), "0", "round the clock");
  fireEvent.keyDown(minute, { key: "ArrowLeft" });
  assert.equal(document.activeElement, segment(view.container, "hour"));
  view.unmount();
});

test("a twelve-hour locale gets a day period segment, set by its letter", () => {
  const seen: (string | null)[] = [];
  const view = renderPanel(<Controlled mode="input" initial="02:30" seen={seen} />, {
    locale: "en",
  });
  const period = segment(view.container, "period");
  assert.equal(period.textContent, "AM");
  typeInto(period, "p");
  assert.deepEqual(seen, ["14:30"]);
  view.unmount();
});

test("deleting a segment empties the value, and clear empties the rest", () => {
  const seen: (string | null)[] = [];
  const view = renderPanel(<Controlled mode="input" initial="14:30" seen={seen} />, {
    locale: "fa",
  });
  const minute = segment(view.container, "minute");
  beforeInput(minute, { inputType: "deleteContentBackward" });
  assert.deepEqual(seen, [null]);
  assert.equal(minute.textContent, "--");
  fireEvent.click(view.getByRole("button", { name: "پاک کردن زمان" }));
  assert.equal(segment(view.container, "hour").textContent, "--");
  assert.equal(view.queryByRole("button", { name: "پاک کردن زمان" }), null, "clear stays drawn");
  view.unmount();
});

test("a value outside the bounds is invalid, and says the range", () => {
  const view = renderPanel(<Controlled mode="input" initial="20:15" min="09:00" max="18:00" />, {
    locale: "fa",
  });
  const status = view.container.querySelector('[role="status"]')!;
  assert.match(status.textContent ?? "", /از ۹:۰۰ تا ۱۸:۰۰/);
  assert.equal(segment(view.container, "hour").getAttribute("aria-invalid"), "true");
  assert.ok(
    segment(view.container, "hour").getAttribute("aria-describedby")?.includes(status.id),
    "the range is not in the description",
  );
  view.unmount();
});

test("the columns refuse rows outside the bounds, and Now rounds to the step", () => {
  const seen: (string | null)[] = [];
  const view = renderPanel(<Controlled min="09:00" max="18:00" seen={seen} />, { locale: "fa" });
  fireEvent.click(view.container.querySelector("[aria-haspopup]")!);
  const hours = document.querySelector('[role="listbox"]')!;
  const row = (text: string) =>
    [...hours.querySelectorAll('[role="option"]')].find((option) => option.textContent === text)!;
  assert.equal(row("۰۸").getAttribute("aria-disabled"), "true");
  assert.equal(row("۰۹").getAttribute("aria-disabled"), null);
  assert.equal(row("۱۹").getAttribute("aria-disabled"), "true");

  fireEvent.click([...document.querySelectorAll("button")].find((b) => b.textContent === "اکنون")!);
  assert.deepEqual(seen, ["14:30"], "14:32 rounded to five minutes");
  view.unmount();
});

test("read-only draws the reading in a read-only field, with nothing to change it", () => {
  const view = renderPanel(<Controlled initial="14:30" readOnly />, { locale: "en" });
  const input = view.container.querySelector("input")!;
  assert.equal(input.readOnly, true);
  assert.match(input.value, /2:30/);
  assert.equal(view.container.querySelector("[aria-haspopup]"), null);
  assert.equal(view.queryByRole("button", { name: "Clear the time" }), null);
  view.unmount();
});
