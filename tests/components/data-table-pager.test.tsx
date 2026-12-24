import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";

import { renderPanel } from "../support/render.tsx";
import { DataTable, type DataColumn } from "../../src/components/ui/data-table.tsx";
import { Button } from "../../src/components/ui/button.tsx";
import { EmptyState } from "../../src/components/ui/empty-state.tsx";
import type { ListEndpoint, ListResult } from "../../src/lib/api/list-query.ts";

interface Row {
  id: string;
  name: string;
}

const ROWS: Row[] = [
  { id: "a", name: "Alpha" },
  { id: "b", name: "Beta" },
];

const COLUMNS: DataColumn<Row>[] = [
  { id: "name", header: "Name", rowHeader: true, cell: (row) => row.name },
];

function draw(endpoint: ListEndpoint, pageSize: number, total = ROWS.length) {
  const result: ListResult<Row> = {
    items: ROWS,
    total,
    page: 1,
    pageSize,
    hasMore: total > ROWS.length,
  };
  return renderPanel(
    <DataTable<Row>
      columns={COLUMNS}
      endpoint={endpoint}
      query={{ page: 1, pageSize }}
      onQueryChange={() => {}}
      result={result}
      rowKey={(row) => row.id}
      label="Records"
      empty={<EmptyState title="None" action={<Button>Add</Button>} />}
    />,
  );
}

test("a list answered whole offers no page size, since it has one page as long as it is", () => {
  // Drawn with a pager, as when the server says more is held than it gave.
  const view = draw({ pagination: "capped" }, ROWS.length, 60);
  assert.ok(view.getByRole("navigation"));
  assert.ok(view.queryByLabelText("Rows per page") === null);
});

test("a paged list still offers its page sizes", () => {
  // More than one page of it, so the table has a pager to draw.
  const view = draw({ pagination: "page-size" }, 25, 60);
  const select = view.getByLabelText("Rows per page") as HTMLSelectElement;
  assert.ok([...select.options].some(({ value }) => value === "25"));
});
