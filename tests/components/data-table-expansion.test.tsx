import assert from "node:assert/strict";
import test from "node:test";

/**
 * What a row that opens into another table owes a screen reader and a
 * keyboard, which is the half of an earlier issue that has nothing to do with geometry.
 *
 * Nothing here asserts a pixel: jsdom lays nothing out, so the window
 * arithmetic is in `data-table-window.test.ts` and the drawn sizes were
 * measured in a browser. What is left is what jsdom is good at — the reading
 * order, the names, and whether a person with no mouse can get out again.
 */
import * as React from "react";
import userEvent from "@testing-library/user-event";

import { renderPanel } from "../support/render.tsx";
import { DataTable, type DataColumn } from "../../src/components/ui/data-table.tsx";
import { EmptyState } from "../../src/components/ui/empty-state.tsx";
import { Button } from "../../src/components/ui/button.tsx";
import type { ListEndpoint, ListResult } from "../../src/lib/api/list-query.ts";

interface Row {
  id: string;
  name: string;
}

const ROWS: Row[] = [
  { id: "a", name: "Alpha" },
  { id: "b", name: "Beta" },
  { id: "c", name: "Gamma" },
];

const COLUMNS: DataColumn<Row>[] = [
  { id: "name", header: "Name", rowHeader: true, cell: (row) => row.name },
];

const ENDPOINT: ListEndpoint = { pagination: "page-size" };

const RESULT: ListResult<Row> = {
  items: ROWS,
  total: ROWS.length,
  page: 1,
  pageSize: 10,
  hasMore: false,
};

const rowKey = (row: Row) => row.id;
const renderExpanded = (row: Row) => (
  <table>
    <caption>Children of {row.name}</caption>
    <tbody>
      <tr>
        <td>
          <button type="button">Act on {row.name}</button>
        </td>
      </tr>
    </tbody>
  </table>
);

/** The one thing every case here varies, so no test writes the other nine props. */
function Harness({
  expanded,
  expandable,
  onChange,
}: {
  expanded: ReadonlySet<string>;
  expandable?: (id: string, row: Row) => boolean;
  onChange?: (next: ReadonlySet<string>) => void;
}) {
  const [open, setOpen] = React.useState(expanded);
  return (
    <DataTable<Row>
      columns={COLUMNS}
      endpoint={ENDPOINT}
      query={{ page: 1, pageSize: 10 }}
      onQueryChange={() => {}}
      result={RESULT}
      rowKey={rowKey}
      label="Records"
      empty={<EmptyState title="None" action={<Button>Add</Button>} />}
      expansion={{
        expanded: open,
        onChange: (next) => {
          setOpen(next);
          onChange?.(next);
        },
        render: renderExpanded,
        expandable,
      }}
    />
  );
}

/** The disclosure control on the row whose header cell reads `name`. */
function disclosureFor(view: ReturnType<typeof renderPanel>, name: string): HTMLButtonElement {
  const header = view.getByRole("rowheader", { name });
  const control = header.closest("tr")!.querySelector<HTMLButtonElement>("button[aria-expanded]");
  assert.ok(control, `no disclosure control on the row named ${name}`);
  return control;
}

test("a shut row says so, and names the panel it governs", () => {
  const view = renderPanel(<Harness expanded={new Set()} />);
  const control = disclosureFor(view, "Alpha");

  assert.equal(control.getAttribute("aria-expanded"), "false");
  // `aria-controls` is what lets a reader jump from the control to the panel
  // rather than hunting for it in the row order. A shut panel is not in the
  // DOM, which is correct and is why the id is asserted rather than the node.
  assert.ok(control.getAttribute("aria-controls"));
  assert.equal(view.container.querySelectorAll("tr[data-expansion]").length, 0);
  view.unmount();
});

test("opening a row puts its children immediately after it, and nowhere else", async () => {
  const user = userEvent.setup();
  const view = renderPanel(<Harness expanded={new Set()} />);
  await user.click(disclosureFor(view, "Beta"));

  const parent = view.getByRole("rowheader", { name: "Beta" }).closest("tr")!;
  const panel = parent.nextElementSibling as HTMLElement;

  // The reading order the whole design turns on: this record, then what is
  // under it, then the next record. A panel appended anywhere else is a table
  // whose children belong to the wrong parent as far as anyone reading it in
  // order is concerned.
  assert.equal(panel.getAttribute("data-expansion"), "b");
  assert.equal(view.container.querySelectorAll("tr[data-expansion]").length, 1);
  assert.equal(
    disclosureFor(view, "Beta").getAttribute("aria-controls"),
    panel.querySelector("[role=group]")!.id,
  );
  view.unmount();
});

test("the panel is named by its record, not by the button that opened it", async () => {
  const user = userEvent.setup();
  const view = renderPanel(<Harness expanded={new Set()} />);
  await user.click(disclosureFor(view, "Gamma"));

  // Six open rows would otherwise be six groups all called "Show this row's
  // child records", which tells a reader nothing about which row they are in.
  const group = view.getByRole("group", { name: "Gamma" });
  assert.ok(group);
  // A group rather than a region: a region is a landmark, and a landmark list
  // with six entries in it has stopped being a landmark list.
  assert.equal(group.getAttribute("role"), "group");
  view.unmount();
});

test("more than one row is open at a time, because that is the case it exists for", async () => {
  const user = userEvent.setup();
  const view = renderPanel(<Harness expanded={new Set()} />);
  await user.click(disclosureFor(view, "Alpha"));
  await user.click(disclosureFor(view, "Gamma"));

  // Comparing children *across* parents is the whole argument for expansion
  // over a record page. Closing one to open the next answers that question one
  // parent at a time, which is what a record page already does.
  assert.equal(view.container.querySelectorAll("tr[data-expansion]").length, 2);
  assert.equal(disclosureFor(view, "Alpha").getAttribute("aria-expanded"), "true");
  assert.equal(disclosureFor(view, "Beta").getAttribute("aria-expanded"), "false");
  view.unmount();
});

test("a caller that wants one at a time gets it by restricting the set", async () => {
  // The documented one-liner, asserted rather than only written down — this is
  // the reason the component does not decide it.
  const user = userEvent.setup();
  function Accordion() {
    const [open, setOpen] = React.useState<ReadonlySet<string>>(new Set());
    return (
      <DataTable<Row>
        columns={COLUMNS}
        endpoint={ENDPOINT}
        query={{ page: 1, pageSize: 10 }}
        onQueryChange={() => {}}
        result={RESULT}
        rowKey={rowKey}
        label="Records"
        empty={<EmptyState title="None" action={<Button>Add</Button>} />}
        expansion={{
          expanded: open,
          onChange: (next) => setOpen(new Set([...next].slice(-1))),
          render: renderExpanded,
        }}
      />
    );
  }
  const view = renderPanel(<Accordion />);
  await user.click(disclosureFor(view, "Alpha"));
  await user.click(disclosureFor(view, "Gamma"));

  assert.equal(view.container.querySelectorAll("tr[data-expansion]").length, 1);
  assert.equal(disclosureFor(view, "Gamma").getAttribute("aria-expanded"), "true");
  view.unmount();
});

test("a record with nothing under it has no control at all, not a dead one", () => {
  const view = renderPanel(<Harness expanded={new Set()} expandable={(id) => id !== "b"} />);
  const beta = view.getByRole("rowheader", { name: "Beta" }).closest("tr")!;

  // The rule `selectable` follows. A disclosure that opens an empty box is a
  // promise the row could not keep; a disabled one is the same promise with an
  // apology attached.
  assert.equal(beta.querySelectorAll("button[aria-expanded]").length, 0);
  assert.equal(beta.querySelectorAll("button:disabled").length, 0);
  view.unmount();
});

test("a row in the open set that cannot be expanded stays shut", () => {
  // Reachable from a restored view: the set is the caller's and the predicate
  // is the caller's, and the two can disagree. The predicate wins, or the
  // table renders a panel for a record it has just said has none.
  const view = renderPanel(<Harness expanded={new Set(["b"])} expandable={(id) => id !== "b"} />);
  assert.equal(view.container.querySelectorAll("tr[data-expansion]").length, 0);
  view.unmount();
});

test("the control is operable from the keyboard, which is the only route for some", async () => {
  const user = userEvent.setup();
  const view = renderPanel(<Harness expanded={new Set()} />);
  const control = disclosureFor(view, "Alpha");

  control.focus();
  await user.keyboard(" ");
  assert.equal(view.container.querySelectorAll("tr[data-expansion]").length, 1);
  await user.keyboard("{Enter}");
  assert.equal(view.container.querySelectorAll("tr[data-expansion]").length, 0);
  view.unmount();
});

test("Escape inside the panel closes it and puts focus back on the control", async () => {
  const user = userEvent.setup();
  const view = renderPanel(<Harness expanded={new Set(["a"])} />);

  const inside = view.getByRole("button", { name: "Act on Alpha" });
  inside.focus();
  await user.keyboard("{Escape}");

  // Getting back out is the half of "operable from the keyboard" that a
  // disclosure usually misses: without this, a nested table with twenty
  // controls in it is twenty tab stops between you and the next record.
  assert.equal(view.container.querySelectorAll("tr[data-expansion]").length, 0);
  assert.equal(document.activeElement, disclosureFor(view, "Alpha"));
  view.unmount();
});

test("the panel row carries its parent's index, so the row count stays honest", () => {
  /**
   * `aria-rowcount` counts records, and a disclosure is not a record. A panel
   * taking the next index would push every row below it out of step with the
   * number the table is announcing — silently, and by a different amount for
   * every row that happens to be open.
   *
   * Over a windowing page on purpose. Below `VIRTUALISE_ABOVE` the table sets
   * neither attribute, so the obvious version of this test compares `null`
   * with `null` and passes however the index is computed — the shape of
   * assertion this repo has already been caught by twice.
   */
  const many = Array.from({ length: 120 }, (_, index) => ({
    id: `r${index}`,
    name: `Record ${index}`,
  }));
  const view = renderPanel(
    <DataTable<Row>
      columns={COLUMNS}
      endpoint={ENDPOINT}
      query={{ page: 1, pageSize: 200 }}
      onQueryChange={() => {}}
      result={{ items: many, total: many.length, page: 1, pageSize: 200, hasMore: false }}
      rowKey={rowKey}
      label="Records"
      empty={<EmptyState title="None" action={<Button>Add</Button>} />}
      expansion={{ expanded: new Set(["r3"]), onChange: () => {}, render: renderExpanded }}
    />,
  );

  const table = view.container.querySelector("table")!;
  assert.equal(table.getAttribute("aria-rowcount"), String(many.length + 1));

  const parent = view.getByRole("rowheader", { name: "Record 3" }).closest("tr")!;
  const panel = parent.nextElementSibling as HTMLElement;
  // 1-based and counting the header, so the fourth record is row five.
  assert.equal(parent.getAttribute("aria-rowindex"), "5");
  assert.equal(panel.getAttribute("data-expansion"), "r3");
  assert.equal(panel.getAttribute("aria-rowindex"), "5");
  // And the record after it is still where the count says it is.
  assert.equal(
    view.getByRole("rowheader", { name: "Record 4" }).closest("tr")!.getAttribute("aria-rowindex"),
    "6",
  );
  view.unmount();
});

test("without the prop there is no disclosure column and no extra cell", () => {
  // The cost of the possibility, which should be nothing. A table that grew a
  // column for a feature nobody asked for is a table every existing screen
  // pays for.
  const view = renderPanel(
    <DataTable<Row>
      columns={COLUMNS}
      endpoint={ENDPOINT}
      query={{ page: 1, pageSize: 10 }}
      onQueryChange={() => {}}
      result={RESULT}
      rowKey={rowKey}
      label="Records"
      empty={<EmptyState title="None" action={<Button>Add</Button>} />}
    />,
  );
  assert.equal(view.container.querySelectorAll("button[aria-expanded]").length, 0);
  assert.equal(
    view.getByRole("rowheader", { name: "Alpha" }).closest("tr")!.children.length,
    COLUMNS.length,
  );
  view.unmount();
});
