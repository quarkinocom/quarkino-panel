import assert from "node:assert/strict";
import test from "node:test";

/**
 * The table primitive draws the panel's table by default, and nothing where a
 * component owns its own geometry.
 */
import * as React from "react";

import { renderPanel } from "../support/render.tsx";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../../src/components/ui/table.tsx";

function Sample({ unstyled }: { unstyled?: boolean }) {
  return (
    <Table unstyled={unstyled}>
      <TableCaption visuallyHidden>Records</TableCaption>
      <TableHeader>
        <TableRow>
          <TableHead>Name</TableHead>
          <TableHead numeric>Amount</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        <TableRow data-state="selected">
          <TableHead scope="row">Ada</TableHead>
          <TableCell numeric>12</TableCell>
        </TableRow>
      </TableBody>
    </Table>
  );
}

test("a heading is a th scoped to its column, unless it says row", () => {
  const { container } = renderPanel(<Sample />);
  const [name, amount, row] = container.querySelectorAll("th");
  assert.equal(name.getAttribute("scope"), "col");
  assert.equal(amount.getAttribute("scope"), "col");
  assert.equal(row.getAttribute("scope"), "row");
});

test("a numeric cell and its heading align to the end in tabular digits", () => {
  const { container } = renderPanel(<Sample />);
  for (const cell of [container.querySelectorAll("th")[1], container.querySelector("td")!]) {
    assert.ok(cell.classList.contains("text-end"), cell.outerHTML);
    assert.ok(cell.classList.contains("tabular-nums"), cell.outerHTML);
  }
});

test("styled by default: a header on the card's fill, row rules and a selected row", () => {
  const { container } = renderPanel(<Sample />);
  assert.ok(container.querySelector("thead")!.classList.contains("bg-surface"));
  const selected = container.querySelector('tbody tr[data-state="selected"]')!;
  assert.ok(selected.className.includes("data-[state=selected]:bg-primary-subtle"));
  assert.ok(selected.classList.contains("border-b"));
});

test("the caption exists even when it is not drawn", () => {
  const { container } = renderPanel(<Sample />);
  const caption = container.querySelector("caption")!;
  assert.equal(caption.textContent, "Records");
  assert.ok(caption.classList.contains("sr-only"));
});

test("unstyled draws nothing but the semantics, which is what DataTable asks for", () => {
  const { container } = renderPanel(<Sample unstyled />);
  assert.equal(container.querySelector("thead")!.className, "");
  assert.equal(container.querySelector("tbody tr")!.className, "");
  // The alignment of a figure is meaning, not decoration, and stays.
  assert.equal(container.querySelector("td")!.className, "text-end tabular-nums");
  assert.equal(container.querySelector("th")!.getAttribute("scope"), "col");
});

test("a caller's className overrides a default rather than sitting beside it", () => {
  const { container } = renderPanel(
    <Table>
      <TableBody>
        <TableRow>
          <TableCell className="px-2">x</TableCell>
        </TableRow>
      </TableBody>
    </Table>,
  );
  const cell = container.querySelector("td")!;
  assert.ok(cell.classList.contains("px-2"));
  assert.ok(!cell.classList.contains("px-4"));
});
