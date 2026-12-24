import assert from "node:assert/strict";
import test from "node:test";

/**
 * A list is one surface. On stage every list drew its rows straight onto the
 * page's ground, with only the pinned cells filled, so each row read as patches
 * of white and grey. The frame is held here by its classes, because jsdom paints
 * nothing.
 */
import * as React from "react";
import { fireEvent } from "@testing-library/react";

import { renderPanel } from "../support/render.tsx";
import { DataTable, type DataColumn } from "../../src/components/ui/data-table.tsx";
import {
  Table,
  TableBody,
  TableCell,
  TableRow,
  TableScroll,
} from "../../src/components/ui/table.tsx";
import type { ListQuery, ListResult } from "../../src/lib/api/list-query.ts";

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
  // The header row is the card's own fill, as on the boards, through the token
  // alone: no fixed colour, and no dark-only class that would part the themes.
  const head = table.querySelector("thead")!;
  assert.ok(head.classList.contains("bg-surface"), head.outerHTML.slice(0, 200));
  assert.ok(!head.classList.contains("bg-surface-raised"));
  assert.ok(![...head.classList].some((name) => name.startsWith("dark:")));
  for (const cell of table.querySelectorAll("thead th")) {
    assert.ok(!cell.className.includes("bg-surface-raised"), cell.outerHTML.slice(0, 200));
  }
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

const pager = (pagination: "page-size" | "cursor", result: ListResult<Row>, page = 1) =>
  renderPanel(
    <DataTable<Row>
      columns={COLUMNS}
      endpoint={{ pagination }}
      query={{ page, pageSize: 10 }}
      onQueryChange={() => {}}
      result={result}
      rowKey={(row) => row.id}
      label="Records"
      empty={null}
    />,
  );

test("a counted list says where the page stands, beside its size, with numbered pages", () => {
  const view = pager("page-size", { ...RESULT, total: 342, page: 2, hasMore: true }, 2);
  assert.ok(view.getByText("Showing 11–20 of 342", { exact: true }));
  assert.ok(view.getByLabelText("Rows per page"));
  assert.ok(view.getByRole("button", { name: "Page 35" }));
});

test("a cursor list counts nothing: no total, no numbers, on by its cursor and back to the start", () => {
  const asked: ListQuery[] = [];
  const view = renderPanel(
    <DataTable<Row>
      columns={COLUMNS}
      endpoint={{ pagination: "cursor" }}
      query={{ page: 2, pageSize: 10, cursor: "c1" }}
      onQueryChange={(query) => asked.push(query)}
      result={{ ...RESULT, total: 20, page: 2, hasMore: true, nextCursor: "c2" }}
      rowKey={(row) => row.id}
      label="Records"
      empty={null}
    />,
  );
  assert.ok(view.queryByText(/^Showing/) === null);
  assert.ok(view.queryByRole("button", { name: /^Page \d/ }) === null);
  fireEvent.click(view.getByRole("button", { name: "Next page" }));
  assert.equal(asked[0]?.page, 3);
  assert.equal(asked[0]?.cursor, "c2");
  fireEvent.click(view.getByRole("button", { name: "First page" }));
  assert.equal(asked[1]?.page, 1);
  assert.equal(asked[1]?.cursor, undefined);
});

test("a column's resize grip is a focusable separator that says its width and its bounds", () => {
  // The route sweep's `focus-order-semantics` passes over exactly this node
  // (`NODE_SUPPRESSIONS`): a separator carrying a value. If it lost either, the
  // record would no longer match and every list route would fail again.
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
      columnPreferences={{ value: { widths: { name: 200 } }, onChange: () => {} }}
    />,
  );
  const grip = view.getByRole("separator", { name: "Resize Name" });
  assert.equal(grip.getAttribute("tabindex"), "0");
  assert.equal(grip.getAttribute("aria-orientation"), "vertical");
  assert.equal(grip.getAttribute("aria-valuenow"), "200");
  assert.equal(grip.getAttribute("aria-valuemin"), "64");
  assert.equal(grip.getAttribute("aria-valuemax"), "720");
  assert.match(grip.outerHTML, /^<[a-z]+\b[^>]*\brole="separator"/);
  assert.match(grip.outerHTML, /^<[^>]*\baria-valuenow="/);
  view.unmount();
});
