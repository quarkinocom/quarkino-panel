import assert from "node:assert/strict";
import test from "node:test";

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

function draw(endpoint: ListEndpoint, pageSize: number) {
  const result: ListResult<Row> = {
    items: ROWS,
    total: ROWS.length,
    page: 1,
    pageSize,
    hasMore: false,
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
  const view = draw({ pagination: "capped" }, ROWS.length);
  assert.ok(view.queryByLabelText("Rows per page") === null);
});

test("a paged list still offers its page sizes", () => {
  const view = draw({ pagination: "page-size" }, 25);
  const select = view.getByLabelText("Rows per page") as HTMLSelectElement;
  assert.ok([...select.options].some(({ value }) => value === "25"));
});
