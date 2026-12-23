import assert from "node:assert/strict";
import test from "node:test";

/**
 * A list is one surface. On stage every list drew its rows straight onto the
 * page's ground, with only the pinned cells filled, so each row read as patches
 * of white and grey. The frame is held here by its classes, because jsdom paints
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

test("a list sits in its own bordered card, under a muted header row", () => {
  const view = renderPanel(
    <DataTable<Row>
      columns={COLUMNS}
      endpoint={{ pagination: "page-size" }}
      query={{ page: 1, pageSize: 10 }}
      onQueryChange={() => {}}
      result={RESULT}
      rowKey={(row) => row.id}
      label="Records"
    />,
  );
  const table = view.getByRole("table", { name: "Records" });
  const frame = table.parentElement!;
  for (const name of ["bg-surface", "border", "border-border", "rounded-surface"]) {
    assert.ok(frame.classList.contains(name), `the frame has no ${name}`);
  }
  assert.ok(table.querySelector("thead")!.classList.contains("bg-surface-raised"));
});
