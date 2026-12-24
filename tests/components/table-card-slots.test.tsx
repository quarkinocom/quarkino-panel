import assert from "node:assert/strict";
import test from "node:test";

/**
 * The boards draw a table in a page of blocks as one card: its title and its
 * filter in the card's head, the link that adds one more at its foot. Held by
 * where each lands in the tree and by the frame's classes, since jsdom paints
 * nothing.
 */
import * as React from "react";

import { renderPanel } from "../support/render.tsx";
import { DataTable, type DataColumn } from "../../src/components/ui/data-table.tsx";
import type { ListResult } from "../../src/lib/api/list-query.ts";

interface Row {
  id: string;
  name: string;
}

const COLUMNS: DataColumn<Row>[] = [
  { id: "name", header: "Name", rowHeader: true, cell: (row) => row.name },
];
const RESULT: ListResult<Row> = {
  items: [{ id: "a", name: "Alpha" }],
  total: 1,
  page: 1,
  pageSize: 10,
  hasMore: false,
};
const FRAME = ["bg-surface", "border", "border-border", "rounded-surface"];

function draw(props: Partial<React.ComponentProps<typeof DataTable<Row>>> = {}) {
  return renderPanel(
    <DataTable<Row>
      columns={COLUMNS}
      endpoint={{ pagination: "page-size" }}
      query={{ page: 1, pageSize: 10 }}
      onQueryChange={() => {}}
      result={RESULT}
      rowKey={(row) => row.id}
      label="Rates"
      empty={<p>Nothing yet</p>}
      {...props}
    />,
  );
}

test("a header and a footer go inside one card, round the rows", () => {
  const view = draw({
    header: <h3>Rates</h3>,
    footer: <a href="/new">New rate</a>,
  });
  const table = view.getByRole("table", { name: "Rates" });
  const card = table.closest("section")!;
  for (const name of FRAME) assert.ok(card.classList.contains(name), `the card has no ${name}`);
  // The rows are not framed a second time inside it.
  assert.ok(!table.parentElement!.classList.contains("rounded-surface"));

  const title = view.getByRole("heading", { name: "Rates" });
  const link = view.getByRole("link", { name: "New rate" });
  assert.ok(card.contains(title) && card.contains(link));
  const before = (a: Node, b: Node) =>
    Boolean(a.compareDocumentPosition(b) & a.DOCUMENT_POSITION_FOLLOWING);
  assert.ok(before(title, table), "the title is not above the rows");
  assert.ok(before(table, link), "the link is not under the rows");
  view.unmount();
});

test("an empty table keeps its head, and leaves the foot to its own empty state", () => {
  const view = draw({
    result: { ...RESULT, items: [], total: 0 },
    header: <h3>Rates</h3>,
    footer: <a href="/new">New rate</a>,
  });
  const empty = view.getByText("Nothing yet");
  const card = empty.closest("section")!;
  assert.ok(card.contains(view.getByRole("heading", { name: "Rates" })));
  for (const name of FRAME) assert.ok(card.classList.contains(name), `the card has no ${name}`);
  assert.equal(view.queryByRole("link", { name: "New rate" }), null);
  view.unmount();
});

test("a failed read keeps its head inside the card", () => {
  const view = draw({
    result: undefined,
    error: { status: 500, message: "It broke", kind: "server" } as never,
    header: <h3>Rates</h3>,
  });
  const title = view.getByRole("heading", { name: "Rates" });
  const card = title.closest("section")!;
  assert.ok(card.classList.contains("rounded-surface"));
  assert.ok(card.textContent!.includes("It broke"));
  view.unmount();
});

test("without either slot the table is the bare frame a list page draws", () => {
  const view = draw();
  const table = view.getByRole("table", { name: "Rates" });
  assert.ok(table.parentElement!.classList.contains("rounded-surface"));
  assert.ok(!table.closest("section")!.classList.contains("rounded-surface"));
  view.unmount();
});
