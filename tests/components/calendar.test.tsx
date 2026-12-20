import assert from "node:assert/strict";
import test from "node:test";

import { fireEvent } from "@testing-library/react";
import * as React from "react";

import { Calendar, type CalendarOptions } from "../../src/components/ui/calendar.tsx";
import { DatePicker } from "../../src/components/ui/date-picker.tsx";
import { ClockProvider } from "../../src/hooks/useNow.tsx";
import { renderPanel } from "../support/render.tsx";

/**
 * The inline grid: one tab stop, the arrow keys, and a day that can be
 * refused. Each test pins the clock, because "today" is part of what decides
 * the tab stop.
 */
const NOW = Date.UTC(2026, 2, 12, 9);

function Controlled(
  props: CalendarOptions & {
    initial?: string | null;
    onPick?: (day: string | null) => void;
  },
) {
  const { initial = null, onPick, ...rest } = props;
  const [value, setValue] = React.useState<string | null>(initial);
  return (
    <ClockProvider now={NOW}>
      <Calendar
        {...rest}
        value={value}
        onValueChange={(next) => {
          setValue(next);
          onPick?.(next);
        }}
      />
    </ClockProvider>
  );
}

const day = (container: HTMLElement, iso: string) =>
  container.querySelector<HTMLButtonElement>(`[data-day="${iso}"]`)!;
const stops = (container: HTMLElement) =>
  [...container.querySelectorAll<HTMLButtonElement>('[data-day][tabindex="0"]')].map(
    (button) => button.dataset.day,
  );
const press = (container: HTMLElement, key: string, init: KeyboardEventInit = {}) =>
  fireEvent.keyDown(document.activeElement ?? container, { key, ...init });

test("the grid has one tab stop, on the value", () => {
  const view = renderPanel(<Controlled initial="2026-03-21" />, { locale: "en" });
  assert.deepEqual(stops(view.container), ["2026-03-21"]);
  view.unmount();
});

test("without a value the stop is today, and each day is named in full", () => {
  const view = renderPanel(<Controlled />, { locale: "en" });
  assert.deepEqual(stops(view.container), ["2026-03-12"]);
  assert.equal(day(view.container, "2026-03-12").getAttribute("aria-current"), "date");
  assert.match(day(view.container, "2026-03-12").getAttribute("aria-label")!, /March 12, 2026/);
  view.unmount();
});

test("the arrows move a day and a week, and follow the reading direction", () => {
  const view = renderPanel(<Controlled initial="2026-03-11" />, { locale: "en" });
  day(view.container, "2026-03-11").focus();
  press(view.container, "ArrowRight");
  assert.equal((document.activeElement as HTMLElement).dataset.day, "2026-03-12");
  press(view.container, "ArrowDown");
  assert.equal((document.activeElement as HTMLElement).dataset.day, "2026-03-19");
  press(view.container, "ArrowUp");
  press(view.container, "ArrowLeft");
  assert.equal((document.activeElement as HTMLElement).dataset.day, "2026-03-11");
  view.unmount();

  const rtl = renderPanel(
    <div dir="rtl">
      <Controlled initial="2026-03-11" />
    </div>,
    { locale: "en" },
  );
  day(rtl.container, "2026-03-11").focus();
  press(rtl.container, "ArrowLeft");
  assert.equal(
    (document.activeElement as HTMLElement).dataset.day,
    "2026-03-12",
    "in a right-to-left grid the next day is to the left",
  );
  rtl.unmount();
});

test("Page Down turns the month and carries focus into it", () => {
  const view = renderPanel(<Controlled initial="2026-01-31" />, { locale: "en" });
  day(view.container, "2026-01-31").focus();
  press(view.container, "PageDown");
  // The 31st is not a day in February; the month clamps rather than rolling on.
  assert.equal((document.activeElement as HTMLElement).dataset.day, "2026-02-28");
  assert.match(view.container.textContent ?? "", /February 2026/);
  press(view.container, "PageUp", { shiftKey: true });
  assert.equal((document.activeElement as HTMLElement).dataset.day, "2025-02-28");
  view.unmount();
});

test("Home and End stay inside the week", () => {
  const view = renderPanel(<Controlled initial="2026-03-11" />, { locale: "en" });
  day(view.container, "2026-03-11").focus();
  press(view.container, "Home");
  assert.equal((document.activeElement as HTMLElement).dataset.day, "2026-03-08");
  press(view.container, "End");
  assert.equal((document.activeElement as HTMLElement).dataset.day, "2026-03-14");
  view.unmount();
});

test("a refused day is aria-disabled, struck through, skipped, and cannot be picked", () => {
  const picked: (string | null)[] = [];
  const view = renderPanel(
    <Controlled
      initial="2026-03-11"
      min="2026-03-05"
      max="2026-03-25"
      isDisabled={(iso) => iso === "2026-03-12" || iso === "2026-03-13"}
      onPick={(next) => picked.push(next)}
    />,
    { locale: "en" },
  );
  const refused = day(view.container, "2026-03-12");
  assert.equal(refused.getAttribute("aria-disabled"), "true");
  assert.match(refused.className, /line-through/, "not told apart by colour alone");
  assert.equal(day(view.container, "2026-03-04").getAttribute("aria-disabled"), "true");
  assert.equal(day(view.container, "2026-03-11").getAttribute("aria-disabled"), null);

  fireEvent.click(refused);
  assert.deepEqual(picked, [], "a refused day was picked");

  day(view.container, "2026-03-11").focus();
  press(view.container, "ArrowRight");
  assert.equal((document.activeElement as HTMLElement).dataset.day, "2026-03-14");
  view.unmount();
});

test("the month buttons stop where the bounds do", () => {
  const view = renderPanel(<Controlled initial="2026-03-11" min="2026-03-01" max="2026-04-10" />, {
    locale: "en",
  });
  const previous = view.getByRole("button", { name: "Previous month" });
  const next = view.getByRole("button", { name: "Next month" });
  assert.equal((previous as HTMLButtonElement).disabled, true);
  assert.equal((next as HTMLButtonElement).disabled, false);
  fireEvent.click(next);
  assert.equal((next as HTMLButtonElement).disabled, true);
  view.unmount();
});

test("the weekend is the locale's: Friday under fa, Saturday and Sunday under en", () => {
  const marked = (locale: "fa" | "en") => {
    const view = renderPanel(<Controlled initial="2026-03-11" weekend />, { locale });
    const days = [...view.container.querySelectorAll<HTMLButtonElement>("[data-day]")]
      .filter((button) => /text-danger-strong/.test(button.className))
      .map((button) => new Date(`${button.dataset.day}T00:00:00Z`).getUTCDay());
    view.unmount();
    return [...new Set(days)].sort();
  };
  assert.deepEqual(marked("fa"), [5]);
  assert.deepEqual(marked("en"), [0, 6]);
});

test("DatePicker draws the same grid, and hands it the bounds", () => {
  const view = renderPanel(
    <ClockProvider now={NOW}>
      <DatePicker value="2026-03-11" onValueChange={() => {}} max="2026-03-20" />
    </ClockProvider>,
    { locale: "en" },
  );
  fireEvent.click(view.container.querySelector("button")!);
  const refused = document.querySelector('[data-day="2026-03-21"]');
  assert.equal(refused?.getAttribute("aria-disabled"), "true");
  assert.equal(document.querySelectorAll('[data-day][tabindex="0"]').length, 1);
  view.unmount();
});

function RangeControlled({
  initial = { from: null, to: null },
  months,
}: {
  initial?: { from: string | null; to: string | null };
  months?: 1 | 2;
}) {
  const [value, setValue] = React.useState(initial);
  return (
    <ClockProvider now={NOW}>
      <Calendar mode="range" value={value} onValueChange={setValue} months={months} />
    </ClockProvider>
  );
}

const status = (container: HTMLElement) =>
  container.querySelector('[role="status"]')?.textContent ?? "";
const band = (container: HTMLElement) =>
  [...container.querySelectorAll<HTMLTableCellElement>("td.bg-primary-subtle")].map(
    (cell) => cell.querySelector<HTMLElement>("[data-day]")!.dataset.day,
  );

test("the band previews under focus as well as the pointer, and the status line counts it", () => {
  const view = renderPanel(<RangeControlled />, { locale: "en" });
  assert.equal(status(view.container), "Choose the first day.");

  fireEvent.click(day(view.container, "2026-03-10"));
  assert.equal(status(view.container), "Choose the last day.");

  // Focus, not only hover: a keyboard sees what a mouse sees.
  fireEvent.focus(day(view.container, "2026-03-13"));
  assert.deepEqual(band(view.container), ["2026-03-10", "2026-03-11", "2026-03-12", "2026-03-13"]);
  assert.equal(status(view.container), "4 days. Choose the last day.");

  fireEvent.pointerEnter(day(view.container, "2026-03-11"));
  assert.equal(band(view.container).length, 2);

  fireEvent.click(day(view.container, "2026-03-16"));
  assert.equal(status(view.container), "7 days selected.");
  view.unmount();
});

test("a day inside a chosen range says so, and the band's ends are logical", () => {
  const view = renderPanel(<RangeControlled initial={{ from: "2026-03-10", to: "2026-03-12" }} />, {
    locale: "en",
  });
  assert.match(
    day(view.container, "2026-03-11").getAttribute("aria-label")!,
    /in the selected range/,
  );
  assert.doesNotMatch(day(view.container, "2026-03-10").getAttribute("aria-label")!, /range/);
  assert.equal(day(view.container, "2026-03-10").getAttribute("aria-pressed"), "true");
  const cell = (iso: string) => day(view.container, iso).closest("td")!.className;
  assert.match(cell("2026-03-10"), /rounded-s-control/);
  assert.doesNotMatch(cell("2026-03-11"), /rounded-[se]-control/);
  assert.match(cell("2026-03-12"), /rounded-e-control/);
  view.unmount();
});

test("the status line counts in the reader's digits", () => {
  const view = renderPanel(<RangeControlled initial={{ from: "2026-03-10", to: "2026-03-23" }} />, {
    locale: "fa",
  });
  assert.equal(status(view.container), "۱۴ روز انتخاب شده است.");
  view.unmount();
});

test("two months draw each day once, with one tab stop across both", () => {
  const view = renderPanel(<RangeControlled months={2} />, { locale: "en" });
  const days = [...view.container.querySelectorAll<HTMLElement>("[data-day]")].map(
    (button) => button.dataset.day,
  );
  assert.equal(new Set(days).size, days.length, "a day is drawn twice");
  assert.equal(days[0], "2026-03-01");
  assert.equal(days[days.length - 1], "2026-04-30");
  assert.equal(stops(view.container).length, 1);
  assert.equal(view.getAllByRole("button", { name: "Previous month" }).length, 1);
  assert.equal(view.getAllByRole("button", { name: "Next month" }).length, 1);
  view.unmount();
});

test("a preset applies and closes, and this month is the display calendar's", () => {
  const picked: unknown[] = [];
  const view = renderPanel(
    <ClockProvider now={Date.UTC(2026, 2, 25, 9)}>
      <DatePicker
        mode="range"
        value={{ from: null, to: null }}
        onValueChange={(next) => picked.push(next)}
      />
    </ClockProvider>,
    { locale: "fa" },
  );
  fireEvent.click(view.container.querySelector("button")!);
  const presets = document.querySelector('[role="group"][aria-label="بازه‌های آماده"]')!;
  const names = [...presets.querySelectorAll("button")].map((button) => button.textContent);
  assert.deepEqual(names, ["امروز", "۷ روز گذشته", "۳۰ روز گذشته", "این ماه"]);
  fireEvent.click([...presets.querySelectorAll("button")].at(-1)!);
  assert.deepEqual(picked, [{ from: "2026-03-21", to: "2026-04-20" }]);
  assert.equal(document.querySelector("[data-day]"), null, "the popover stayed open");
  view.unmount();
});

test("a preset the bounds leave nothing of is offered disabled; [] offers none", () => {
  const view = renderPanel(
    <ClockProvider now={NOW}>
      <DatePicker
        mode="range"
        value={{ from: null, to: null }}
        onValueChange={() => {}}
        max="2026-03-01"
      />
    </ClockProvider>,
    { locale: "en" },
  );
  fireEvent.click(view.container.querySelector("button")!);
  const today = [...document.querySelectorAll("button")].find(
    (b) => b.textContent === "Today" && b.getAttribute("aria-pressed") !== null,
  )!;
  assert.equal((today as HTMLButtonElement).disabled, true);
  view.unmount();

  const none = renderPanel(
    <DatePicker
      mode="range"
      value={{ from: null, to: null }}
      onValueChange={() => {}}
      presets={[]}
    />,
    { locale: "en" },
  );
  fireEvent.click(none.container.querySelector("button")!);
  assert.equal(document.querySelector('[aria-label="Quick ranges"]'), null);
  none.unmount();
});

test("the clear button is a sibling of the trigger, named, and absent when there is nothing to clear", () => {
  const Picker = ({ disabled }: { disabled?: boolean }) => {
    const [value, setValue] = React.useState<string | null>("2026-09-22");
    return <DatePicker value={value} onValueChange={setValue} weekday="long" disabled={disabled} />;
  };
  const view = renderPanel(<Picker />, { locale: "fa" });
  const clear = view.getByRole("button", { name: "پاک کردن تاریخ" });
  const trigger = view.container.querySelector<HTMLButtonElement>("[aria-haspopup]")!;
  assert.equal(trigger.contains(clear), false, "a button inside the trigger");
  assert.match(trigger.textContent ?? "", /سه‌شنبه ۳۱ شهریور ۱۴۰۵/);

  fireEvent.click(clear);
  assert.equal(view.queryByRole("button", { name: "پاک کردن تاریخ" }), null);
  assert.equal(document.activeElement, trigger, "focus fell to the page");
  assert.equal(document.querySelector("[data-day]"), null, "clearing opened the popover");
  view.unmount();

  const disabled = renderPanel(<Picker disabled />, { locale: "fa" });
  assert.equal(disabled.queryByRole("button", { name: "پاک کردن تاریخ" }), null);
  disabled.unmount();
});
