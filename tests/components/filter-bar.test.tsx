import assert from "node:assert/strict";
import test from "node:test";

/**
 * What the filter sheet says about the list it is covering.
 *
 * On a phone the panel hides the result count, the chips row and the list all
 * at once, so six filter changes produced no feedback until it was dismissed.
 * The geometry of that is a browser's — `e2e/sheet.spec.ts` holds the dividers
 * and `e2e/catalogue.spec.ts` opens the panel and measures it. What is here is
 * everything the arrangement *decides*: which rows exist, what they read, and
 * which of the two live regions is the one that speaks.
 */
import * as React from "react";
import userEvent from "@testing-library/user-event";

import { renderPanel } from "../support/render.tsx";
import { FilterBar, type FilterBarProps } from "../../src/components/ui/filter-bar.tsx";
import type { ListQuery } from "../../src/lib/api/list-query.ts";

const FILTERS = [
  {
    key: "status",
    kind: "select" as const,
    label: "Status",
    options: [
      { value: "active", label: "Active" },
      { value: "archived", label: "Archived" },
    ],
  },
  { key: "featured", kind: "boolean" as const, label: "Featured" },
];

const FILTERED: ListQuery = {
  page: 1,
  pageSize: 25,
  search: "north",
  filters: { status: "active" },
};

/**
 * The bar over a query it owns, so a test can press *clear all* and read what
 * came back rather than asserting on the callback's argument.
 */
function Harness({
  initial = { page: 1, pageSize: 25 },
  ...props
}: Partial<FilterBarProps> & { initial?: ListQuery }) {
  const [query, setQuery] = React.useState<ListQuery>(initial);
  return (
    <FilterBar
      filters={FILTERS}
      endpoint={{ pagination: "page-size", searchable: true }}
      query={query}
      onQueryChange={setQuery}
      {...props}
    />
  );
}

/** The panel, open. There is no `defaultOpen` to reach for: the sheet is the component's. */
async function openSheet(
  screen: ReturnType<typeof renderPanel>,
  user: ReturnType<typeof userEvent.setup>,
  // The trigger carries the count beside the word, so this is never exact —
  // and it is a parameter because the last test in this file is in Persian.
  name: RegExp = /Filters/,
) {
  await user.click(screen.getByRole("button", { name }));
  return screen.findByRole("dialog");
}

function pairs(dialog: HTMLElement): [string, string][] {
  const list = dialog.querySelector("dl");
  if (!list) return [];
  return Array.from(list.children).map((row) => [
    row.querySelector("dt")!.textContent!,
    row.querySelector("dd")!.textContent!,
  ]);
}

test("the sheet says what is applied and what it leaves", async () => {
  const user = userEvent.setup();
  const screen = renderPanel(<Harness initial={FILTERED} resultCount={128} />);

  const dialog = await openSheet(screen, user);
  assert.deepEqual(pairs(dialog), [
    ["Filters", "2"],
    ["Results", "128"],
  ]);
});

/**
 * AC3. `resultCount` is an enrichment a caller may have — the backend has no
 * admin facet endpoint — so a sheet whose caller passes none must not draw
 * a row for it, and must not draw a nought either.
 */
test("a caller with no count gets no results row, in the bar or the sheet", async () => {
  const user = userEvent.setup();
  const screen = renderPanel(<Harness initial={FILTERED} />);

  assert.equal(screen.container.querySelector("p[aria-live]"), null);

  const dialog = await openSheet(screen, user);
  assert.deepEqual(pairs(dialog), [["Filters", "2"]]);
  assert.doesNotMatch(dialog.textContent ?? "", /\b0\b/);
});

/** And a sheet with nothing to say at all does not draw the footer's rule. */
test("no count and no filter is no footer", async () => {
  const user = userEvent.setup();
  const screen = renderPanel(<Harness />);

  const dialog = await openSheet(screen, user);
  assert.equal(dialog.querySelector("dl"), null);
});

/**
 * AC4, which is the repo's own rule about the one number this component reads.
 * "Nothing matched" and "nothing is narrowing the list" are different facts,
 * and a reader meeting `0` in both places cannot tell which they have.
 */
test("zero is not empty: a count of nought and an unfiltered query read differently", async () => {
  const user = userEvent.setup();

  const matched = renderPanel(<Harness initial={FILTERED} resultCount={0} />);
  assert.deepEqual(pairs(await openSheet(matched, user)), [
    ["Filters", "2"],
    ["Results", "0"],
  ]);
  matched.unmount();

  const unfiltered = renderPanel(<Harness resultCount={0} />);
  assert.deepEqual(pairs(await openSheet(unfiltered, user)), [
    ["Filters", "None"],
    ["Results", "0"],
  ]);
});

/**
 * AC2's half that no gate can see.
 *
 * A modal Radix dialog leaves the application root in the accessibility tree
 * in this version — measured at 375px on `/catalog/FilterBar`, and again on
 * `/catalog/Modal`, so it is the library rather than anything `Sheet` does. The
 * bar's readout is therefore still live behind the scrim, and two polite
 * regions carrying the same number announce it twice.
 */
test("one live region at a time: the bar goes quiet while the sheet is up", async () => {
  const user = userEvent.setup();
  const screen = renderPanel(<Harness initial={FILTERED} resultCount={128} />);

  const readout = screen.container.querySelector("p[aria-live]")!;
  assert.equal(readout.getAttribute("aria-live"), "polite");

  const dialog = await openSheet(screen, user);
  assert.equal(readout.getAttribute("aria-live"), "off");
  assert.equal(dialog.querySelector("dl")!.getAttribute("aria-live"), "polite");

  await user.keyboard("{Escape}");
  await screen.findByRole("button", { name: /Filters/ });
  assert.equal(readout.getAttribute("aria-live"), "polite");
});

/**
 * AC5. The chips row is behind the scrim too, and it is where `clear-all`
 * lives — so from inside the panel the only way out of six filters was six
 * controls, one at a time.
 */
test("clear all works from inside the sheet, and leaves it open", async () => {
  const user = userEvent.setup();
  const screen = renderPanel(<Harness initial={FILTERED} resultCount={128} />);

  const dialog = await openSheet(screen, user);
  await user.click(screen.getByRole("button", { name: "Clear all" }));

  // Still up: watching the count go back to the whole list is the point of the
  // row above the button.
  assert.equal(dialog.isConnected, true);
  assert.deepEqual(pairs(dialog), [
    ["Filters", "None"],
    ["Results", "128"],
  ]);
  // And the action goes with the thing it acted on.
  assert.equal(screen.queryByRole("button", { name: "Clear all" }), null);
});

/**
 * The prop the catalogue's `long` cell passes, and the reason it exists: a bar
 * inside a floating window is 320px wide at 1440px and the media query says
 * *wide*. `auto` keeps both renderings in the DOM and switches with CSS — the
 * `ResponsiveTable` bargain, so nothing hydrates into the branch it guessed
 * wrong — and `sheet` renders one.
 */
test("layout sheet draws the panel only, at any width", async () => {
  const auto = renderPanel(<Harness />);
  const autoTrigger = auto.getByRole("button", { name: /Filters/ });
  assert.match(autoTrigger.className, /md:hidden/);
  assert.equal(auto.getAllByLabelText("Status").length, 1, "the inline row is in the DOM");
  auto.unmount();

  const sheet = renderPanel(<Harness layout="sheet" />);
  const trigger = sheet.getByRole("button", { name: /Filters/ });
  assert.doesNotMatch(trigger.className, /md:hidden/);
  assert.equal(sheet.queryByLabelText("Status"), null, "and here it is not");
});

/** `i18n`: every figure a person reads goes through a formatter, digits included. */
test("the figures are the locale's digits", async () => {
  const user = userEvent.setup();
  const screen = renderPanel(<Harness initial={FILTERED} resultCount={128} />, { locale: "fa" });

  const dialog = await openSheet(screen, user, /فیلترها/);
  assert.deepEqual(pairs(dialog), [
    ["فیلترها", "۲"],
    ["نتیجه‌ها", "۱۲۸"],
  ]);
});

test("the count is said and not drawn until a filter narrows the list, then drawn", async () => {
  // The whole count is the "All" tab's and the pager's to show, as the boards
  // draw it; the line stays the region a filter's answer is announced in.
  const whole = renderPanel(<Harness resultCount={45} />);
  const said = whole.getByText("45 results");
  assert.ok(said.classList.contains("sr-only"));
  assert.equal(said.getAttribute("aria-live"), "polite");
  whole.unmount();

  const narrowed = renderPanel(<Harness initial={FILTERED} resultCount={3} />);
  assert.ok(!narrowed.getByText("3 results").classList.contains("sr-only"));
  narrowed.unmount();
});
