import assert from "node:assert/strict";
import test from "node:test";

import { act, fireEvent } from "@testing-library/react";
import * as React from "react";

import { Combobox, type ComboboxOption } from "../../src/components/ui/combobox.tsx";
import { renderPanel } from "../support/render.tsx";

/** Ranking, the marked span, and a multiple choice with a cap. */

const OPTIONS: ComboboxOption[] = [
  { value: "1", label: "Northern depot" },
  { value: "2", label: "Depot" },
  { value: "3", label: "Main road", description: "Beside the depot" },
  { value: "4", label: "Depot east" },
];

const type = (view: ReturnType<typeof renderPanel>, text: string) => {
  const input = view.getByRole("combobox");
  fireEvent.focus(input);
  fireEvent.change(input, { target: { value: text } });
};
const rows = () =>
  [...document.querySelectorAll('[role="option"]')].map((row) => row.textContent ?? "");

test("local options are ordered exact, prefix, substring, then description, stably", () => {
  const view = renderPanel(<Combobox options={OPTIONS} value={null} onValueChange={() => {}} />, {
    locale: "en",
  });
  type(view, "depot");
  assert.deepEqual(rows(), ["Depot", "Depot east", "Northern depot", "Main roadBeside the depot"]);
  view.unmount();
});

test("a fetcher's order is the server's, and is not re-ranked", async () => {
  const view = renderPanel(
    <Combobox fetcher={async () => OPTIONS} debounceMs={0} value={null} onValueChange={() => {}} />,
    { locale: "en" },
  );
  type(view, "depot");
  await act(() => new Promise((resolve) => setTimeout(resolve, 20)));
  assert.deepEqual(
    rows().map((row) => row.split("Beside")[0]),
    ["Northern depot", "Depot", "Main road", "Depot east"],
  );
  view.unmount();
});

test("the matched span is one mark in the original text, found through the fold", () => {
  const view = renderPanel(
    <Combobox
      options={[{ value: "1", label: "کتاب‌های درسی" }]}
      value={null}
      onValueChange={() => {}}
    />,
    { locale: "fa" },
  );
  // Typed with an Arabic yeh; the label has a Persian one after a ZWNJ.
  type(view, "هاي");
  const marks = document.querySelectorAll('[role="option"] mark');
  assert.equal(marks.length, 1);
  assert.equal(marks[0]!.textContent, "های");
  assert.equal(document.querySelector('[role="option"]')!.textContent, "کتاب‌های درسی");
  view.unmount();
});

function Many({ initial }: { initial: string[] }) {
  const [value, setValue] = React.useState(initial);
  return (
    <Combobox
      multiple
      max={2}
      maxVisibleChips={1}
      showCount
      options={OPTIONS}
      value={value}
      onValueChange={setValue}
    />
  );
}

test("at the cap the rest is refused and the list says why; the chips collapse into a count", () => {
  const view = renderPanel(<Many initial={["1", "2"]} />, { locale: "fa" });
  const more = view.getByRole("button", { name: "۱ مورد دیگر" });
  const input = view.getByRole("combobox");
  const readout = document.getElementById(
    (input.getAttribute("aria-describedby") ?? "").split(" ").at(-1)!,
  );
  assert.equal(readout?.textContent, "۲ از ۲ انتخاب شده است");

  fireEvent.click(more);
  const refused = [...document.querySelectorAll('[role="option"]')].map((row) =>
    row.getAttribute("aria-disabled"),
  );
  assert.deepEqual(refused, [null, null, "true", "true"], "a chosen option must stay releasable");
  assert.match(document.body.textContent ?? "", /حداکثر ۲ مورد را می‌توانید انتخاب کنید/);
  view.unmount();
});

test("below minChars nothing is fetched, and the list says how many to type", async () => {
  const asked: string[] = [];
  const view = renderPanel(
    <Combobox
      fetcher={async ({ query }) => {
        asked.push(query);
        return OPTIONS;
      }}
      debounceMs={0}
      minChars={2}
      value={null}
      onValueChange={() => {}}
    />,
    { locale: "en" },
  );
  type(view, "d");
  await act(() => new Promise((resolve) => setTimeout(resolve, 20)));
  assert.deepEqual(asked, []);
  assert.match(document.body.textContent ?? "", /Type 2 characters to search\./);
  type(view, "de");
  await act(() => new Promise((resolve) => setTimeout(resolve, 20)));
  assert.deepEqual(asked, ["de"]);
  view.unmount();
});
