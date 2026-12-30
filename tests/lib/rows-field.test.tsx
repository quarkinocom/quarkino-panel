/** The field that holds rows: each cell writes its own property and leaves the rest. */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { fireEvent, screen } from "@testing-library/react";

import type { RowsConfig, RowValue } from "../../src/lib/pages/rows-field.tsx";
import { RowsField } from "../../src/lib/pages/RowsField.tsx";
import { renderPanel } from "../support/render.tsx";

const rows: RowsConfig = {
  columns: [
    { name: "key", header: "Key", kind: "text", ltr: true },
    { name: "percent", header: "Percent", kind: "number", min: 0, max: 100 },
    { name: "compound", header: "Compound", kind: "check" },
    { name: "kind", header: "Kind", kind: "select", options: [{ value: "ADD", label: "Add-on" }] },
  ],
  newRow: { compound: false },
  add: "Add a component",
};

function show(first: RowValue[]) {
  const seen: { value: RowValue[] } = { value: first };
  function Held() {
    const [value, setValue] = React.useState(first);
    seen.value = value;
    return (
      <RowsField
        field={{
          key: "parts",
          type: "PAGE_ROWS",
          label: "Parts",
          required: true,
          config: { rows },
        }}
        value={value}
        onChange={setValue}
        onBlur={() => {}}
        path="parts"
      />
    );
  }
  renderPanel(<Held />);
  return seen;
}

test("each kind of cell writes its own property, and nothing beside it", () => {
  // `priority` has no column, and an edit must not lose it.
  const seen = show([{ key: "vat", percent: 7, compound: false, priority: 3 }]);
  fireEvent.change(screen.getByRole("textbox", { name: /^Key/ }), { target: { value: "duty" } });
  fireEvent.click(screen.getByRole("checkbox", { name: /^Compound/ }));
  fireEvent.change(screen.getByRole("combobox", { name: /^Kind/ }), { target: { value: "ADD" } });
  assert.deepEqual(seen.value, [
    { key: "duty", percent: 7, compound: true, priority: 3, kind: "ADD" },
  ]);
});

test("a row is added as the binding starts one", () => {
  const seen = show([]);
  fireEvent.click(screen.getByRole("button", { name: "Add a component" }));
  assert.deepEqual(seen.value, [{ compound: false }]);
});

test("a row is checked by its columns, and a row with nothing in it is no answer", async () => {
  const { validateRows } = await import("../../src/lib/pages/rows-field.tsx");
  const config = {
    rows: {
      columns: [
        {
          name: "name",
          header: "Name",
          kind: "text",
          required: true,
          unique: true,
          pattern: "^[a-z]+$",
        },
        { name: "width", header: "Width", kind: "number", min: 1, max: 10 },
      ],
      newRow: {},
    },
  };
  assert.equal(validateRows([{ name: "card", width: 4 }, {}], { config }), null);
  assert.equal(validateRows([{ name: "", width: null }], { config }), null);
  assert.deepEqual(validateRows([{ width: 4 }], { config }), { key: "rows-invalid" });
  assert.deepEqual(validateRows([{ name: "Card" }], { config }), { key: "rows-invalid" });
  assert.deepEqual(validateRows([{ name: "card", width: 11 }], { config }), {
    key: "rows-invalid",
  });
  assert.deepEqual(validateRows([{ name: "card" }, { name: "card " }], { config }), {
    key: "duplicate-keys",
  });
});

test("a text cell is held to its bytes, a placeholder apart", async () => {
  const { validateRows } = await import("../../src/lib/pages/rows-field.tsx");
  const config = {
    rows: {
      columns: [
        { name: "data", header: "Data", kind: "text", maxBytes: 8, maxBytesUnless: "\\{\\{" },
      ],
      newRow: {},
    },
  };
  assert.equal(validateRows([{ data: "abcdefgh" }], { config }), null);
  assert.deepEqual(validateRows([{ data: "abcdefghi" }], { config }), { key: "rows-invalid" });
  // Four Persian letters are eight bytes, and five are ten.
  assert.equal(validateRows([{ data: "سلام" }], { config }), null);
  assert.deepEqual(validateRows([{ data: "سلامت" }], { config }), { key: "rows-invalid" });
  // Its length is known only once the placeholder is filled in.
  assert.equal(validateRows([{ data: "order:{{orderNumber}}" }], { config }), null);
});
