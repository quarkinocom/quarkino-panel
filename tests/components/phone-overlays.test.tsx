import assert from "node:assert/strict";
import test, { afterEach, beforeEach } from "node:test";

/**
 * What a phone gets instead: a sheet of actions for a menu, cards for a table,
 * and the same promises kept by both. Where a dialog is the same element
 * arranged by CSS there is nothing here to ask; a browser holds that.
 */
import * as React from "react";
import { act, fireEvent, screen } from "@testing-library/react";

import { renderPanel } from "../support/render.tsx";
import { setMediaQuery } from "../support/dom.ts";
import { MOBILE_QUERY } from "../../src/hooks/useMediaQuery.ts";
import { DataTable, type DataColumn } from "../../src/components/ui/data-table.tsx";
import { RecordActions } from "../../src/components/ui/record-actions.tsx";
import { ListShell } from "../../src/components/ui/list-shell.tsx";
import type { ListQuery } from "../../src/lib/api/list-query.ts";

beforeEach(() => setMediaQuery(MOBILE_QUERY, true));
afterEach(() => setMediaQuery(MOBILE_QUERY, false));

const settle = (ms = 50) =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, ms));
  });
const button = (root: HTMLElement, name: string) =>
  [...root.querySelectorAll("button")].find((node) => node.textContent === name)!;

test("a row's actions open as a sheet named for the record, with a way out", async () => {
  const ran: string[] = [];
  const view = renderPanel(
    <RecordActions
      record="Ada"
      actions={[
        { id: "edit", label: "Edit", onSelect: () => void ran.push("edit") },
        {
          id: "delete",
          label: "Delete",
          tone: "danger",
          onSelect: () => void ran.push("delete"),
          confirm: {
            title: "Delete Ada?",
            description: "Deletes 1 record.",
            confirmLabel: "Delete for good",
            cancelLabel: "Keep",
          },
        },
      ]}
    />,
  );
  const trigger = view.container.querySelector("button")!;
  fireEvent.click(trigger);
  await settle();

  const sheet = view.layerRoot.querySelector('[role="dialog"]')!;
  assert.ok(sheet, "the trigger opened nothing");
  assert.equal(document.getElementById(sheet.getAttribute("aria-labelledby")!)?.textContent, "Ada");
  assert.ok(button(view.layerRoot, "Cancel"));

  fireEvent.click(button(view.layerRoot, "Edit"));
  await settle();
  assert.deepEqual(ran, ["edit"]);

  // The destructive one still asks, and does nothing on the press that chose it.
  fireEvent.click(trigger);
  await settle();
  fireEvent.click(button(view.layerRoot, "Delete"));
  await settle();
  assert.deepEqual(ran, ["edit"]);
  assert.ok(view.layerRoot.querySelector('[role="alertdialog"]'));
  fireEvent.click(button(view.layerRoot, "Delete for good"));
  await settle();
  assert.deepEqual(ran, ["edit", "delete"]);
});

interface Row {
  id: string;
  name: string;
  state: string;
  uses: string;
}
const ROWS: Row[] = [
  { id: "a", name: "Alpha", state: "Active", uses: "12" },
  { id: "b", name: "Beta", state: "Off", uses: "3" },
];
const COLUMNS: DataColumn<Row>[] = [
  { id: "name", header: "Name", rowHeader: true, sortable: true, cell: (row) => row.name },
  { id: "state", header: "State", cell: (row) => row.state },
  { id: "uses", header: "Uses", numeric: true, cell: (row) => row.uses },
  {
    id: "actions",
    header: "Actions",
    headerHidden: true,
    cell: (row) => <button type="button">Act on {row.name}</button>,
  },
];

function Table(props: Partial<React.ComponentProps<typeof DataTable<Row>>>) {
  return (
    <DataTable<Row>
      columns={COLUMNS}
      endpoint={{ pagination: "page-size", sortable: ["name"] }}
      query={{ page: 1, pageSize: 10 }}
      onQueryChange={() => {}}
      result={{ items: ROWS, total: 2, page: 1, pageSize: 10, hasMore: false }}
      rowKey={(row) => row.id}
      label="Records"
      empty={<p>None</p>}
      {...props}
    />
  );
}

test("a table is a named list of cards, and no column is lost without a layout", () => {
  const view = renderPanel(<Table />);
  assert.equal(view.container.querySelector("table"), null);
  const list = view.container.querySelector("ul")!;
  assert.equal(list.getAttribute("aria-label"), "Records");
  assert.equal(list.children.length, 2);
  const first = list.children[0]!;
  assert.deepEqual(
    [...first.querySelectorAll("dt")].map((node) => node.textContent),
    ["State", "Uses"],
  );
  assert.ok(button(first as HTMLElement, "Act on Alpha"));
});

test("a named layout draws its columns only, and the end figure keeps its heading", () => {
  const view = renderPanel(<Table card={{ chips: ["state"], end: "uses" }} />);
  const first = view.container.querySelector("ul")!.children[0]!;
  assert.deepEqual(
    [...first.querySelectorAll("dl")].map((node) => node.textContent),
    ["Uses12"],
  );
  assert.match(first.textContent ?? "", /Active/);
});

test("the order can still be changed where there are no headers to press, from a small line", async () => {
  const asked: ListQuery[] = [];
  renderPanel(<Table onQueryChange={(query) => asked.push(query)} />);
  // The board's "↓ newest" line, not a select that takes a row of its own.
  assert.equal(document.querySelector('select[aria-label="Sort by"]'), null);
  const line = screen.getByRole("button", { name: "Sort by: Default order" });
  fireEvent.keyDown(line, { key: "Enter" });
  fireEvent.click(await screen.findByRole("menuitemradio", { name: "Name, descending" }));
  assert.deepEqual(asked[0]?.sort, [{ field: "name", dir: "desc" }]);
});

test("a card selects its record, and the page's box selects them all", () => {
  let selected: ReadonlySet<string> = new Set();
  const view = renderPanel(
    <Table selection={{ selected, onChange: (next) => (selected = next) }} />,
  );
  const boxes = [...view.container.querySelectorAll<HTMLElement>('[role="checkbox"]')];
  assert.equal(boxes.length, 3);
  fireEvent.click(boxes[1]!);
  assert.deepEqual([...selected], ["a"]);
  fireEvent.click(boxes[0]!);
  assert.deepEqual([...selected].sort(), ["a", "b"]);
});

test("a list page's one action floats on a phone, and a refused page has none", () => {
  const shell = (status: "ready" | "forbidden") => (
    <ListShell status={status} title="Roles" primaryAction={<button type="button">New</button>}>
      <p>rows</p>
    </ListShell>
  );
  const view = renderPanel(shell("ready"));
  assert.ok(button(view.container, "New").parentElement!.classList.contains("page-action"));
  view.unmount();
  const refused = renderPanel(shell("forbidden"));
  assert.equal(button(refused.container, "New"), undefined);
});

test("a card's meta line leaves an empty value out, with its separator", () => {
  const columns: DataColumn<Row>[] = [
    COLUMNS[0]!,
    { id: "state", header: "State", cell: (row) => row.state || "—", blank: (row) => !row.state },
    { id: "uses", header: "Uses", cell: (row) => row.uses },
  ];
  const view = renderPanel(
    <Table
      columns={columns}
      card={{ meta: ["state", "uses"] }}
      result={{
        items: [{ id: "a", name: "Alpha", state: "", uses: "12" }],
        total: 1,
        page: 1,
        pageSize: 10,
        hasMore: false,
      }}
    />,
  );
  const card = view.container.querySelector("ul")!.children[0]!;
  assert.doesNotMatch(card.textContent ?? "", /—/);
  assert.doesNotMatch(card.textContent ?? "", /State/);
  assert.match(card.textContent ?? "", /Uses 12/);
  assert.equal(card.querySelectorAll('[aria-hidden="true"]').length, 0);
});
