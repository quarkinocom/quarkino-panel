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
import { DataTable, pagesAround, type DataColumn } from "../../src/components/ui/data-table.tsx";
import {
  Table,
  TableBody,
  TableCell,
  TableRow,
  TableScroll,
} from "../../src/components/ui/table.tsx";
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
      empty={null}
    />,
  );
  const table = view.getByRole("table", { name: "Records" });
  const frame = table.parentElement!;
  for (const name of ["bg-surface", "border", "border-border", "rounded-surface"]) {
    assert.ok(frame.classList.contains(name), `the frame has no ${name}`);
  }
  assert.ok(table.querySelector("thead")!.classList.contains("bg-surface-raised"));
});

test("a list that fits on its first page has no page bar, and one with a second page has", () => {
  const draw = (result: ListResult<Row>, pagination: "page-size" | "capped" = "page-size") =>
    renderPanel(
      <DataTable<Row>
        columns={COLUMNS}
        endpoint={{ pagination }}
        query={{ page: 1, pageSize: 10 }}
        onQueryChange={() => {}}
        result={result}
        rowKey={(row) => row.id}
        label="Records"
        empty={null}
      />,
    );
  const short = draw(RESULT);
  assert.ok(short.queryByRole("button", { name: "Next page" }) === null);
  assert.ok(short.queryByLabelText("Rows per page") === null);
  short.unmount();

  // Every row in hand: no pages, and no size made of its own row count.
  const whole = draw({ ...RESULT, total: 30, pageSize: 30 }, "capped");
  assert.ok(whole.queryByLabelText("Rows per page") === null);
  whole.unmount();

  const long = draw({ ...RESULT, total: 30 });
  assert.ok(long.getByRole("button", { name: "Next page" }));
  assert.ok(long.getByLabelText("Rows per page"));
  assert.equal(long.getByRole("button", { name: "Page 1" }).getAttribute("aria-current"), "page");
  assert.ok(long.getByRole("button", { name: "Page 3" }).getAttribute("aria-current") === null);
});

test("a table that stands on the page is drawn on the same card as a list", () => {
  const view = renderPanel(
    <TableScroll label="Reasons" framed>
      <Table>
        <TableBody>
          <TableRow>
            <TableCell>Damaged</TableCell>
          </TableRow>
        </TableBody>
      </Table>
    </TableScroll>,
  );
  const frame = view.getByRole("table").parentElement!;
  for (const name of ["bg-surface", "border", "border-border", "rounded-surface"]) {
    assert.ok(frame.classList.contains(name), `the frame has no ${name}`);
  }
});

test("a long list numbers its pages, with gaps, and marks the one it is on", () => {
  assert.deepEqual(pagesAround(1, 1), []);
  assert.deepEqual(pagesAround(2, 4), [1, 2, 3, 4]);
  assert.deepEqual(pagesAround(1, 20), [1, 2, 3, 4, 5, null, 20]);
  assert.deepEqual(pagesAround(10, 20), [1, null, 9, 10, 11, null, 20]);
  assert.deepEqual(pagesAround(20, 20), [1, null, 16, 17, 18, 19, 20]);
});
