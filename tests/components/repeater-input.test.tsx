import assert from "node:assert/strict";
import test from "node:test";

/**
 * `RepeaterInput`: a table of inputs that grows, as one field.
 */
import * as React from "react";
import { fireEvent } from "@testing-library/react";

import { renderPanel } from "../support/render.tsx";
import { FormField } from "../../src/components/ui/form-field.tsx";
import { Input } from "../../src/components/ui/input.tsx";
import { RepeaterInput, type RepeaterColumn } from "../../src/components/ui/repeater-input.tsx";

interface Row {
  name: string;
}

const columns: RepeaterColumn<Row>[] = [
  {
    key: "name",
    header: "Tier",
    render: ({ row, label, update, disabled, readOnly, invalid }) => (
      <Input
        aria-label={label}
        value={row.name}
        disabled={disabled}
        readOnly={readOnly}
        invalid={invalid}
        onChange={(event) => update({ name: event.target.value })}
      />
    ),
  },
];

function Harness(props: {
  initial?: Row[];
  readOnly?: boolean;
  disabled?: boolean;
  min?: number;
  max?: number;
}) {
  const [rows, setRows] = React.useState<Row[]>(props.initial ?? []);
  return (
    <>
      <FormField label="Price tiers">
        <RepeaterInput<Row>
          value={rows}
          onChange={setRows}
          columns={columns}
          createRow={() => ({ name: "" })}
          readOnly={props.readOnly}
          disabled={props.disabled}
          min={props.min}
          max={props.max}
        />
      </FormField>
      <output>{rows.map((row) => row.name).join("|")}</output>
    </>
  );
}

const stored = (container: HTMLElement) => container.querySelector("output")!.textContent;

test("the group is named by the field and each cell by its column and row", () => {
  const view = renderPanel(<Harness initial={[{ name: "Retail" }, { name: "Wholesale" }]} />);
  assert.ok(view.getByRole("group", { name: /Price tiers/ }));
  assert.equal(
    (view.getByRole("textbox", { name: "Tier, row 1" }) as HTMLInputElement).value,
    "Retail",
  );
  assert.ok(view.getByRole("textbox", { name: "Tier, row 2" }));
  assert.ok(view.getByRole("columnheader", { name: "Tier" }));
});

test("no cell claims the field's own id", () => {
  const view = renderPanel(<Harness initial={[{ name: "Retail" }]} />);
  const group = view.getByRole("group", { name: /Price tiers/ });
  const ids = [...view.container.querySelectorAll("[id]")].map((node) => node.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(group.id);
  assert.equal(view.getByRole("textbox", { name: "Tier, row 1" }).id, "");
});

test("adding appends an empty row and moves the focus into it", () => {
  const view = renderPanel(<Harness initial={[{ name: "Retail" }]} />);
  fireEvent.click(view.getByRole("button", { name: "Add a row" }));
  assert.equal(stored(view.container), "Retail|");
  assert.equal(document.activeElement, view.getByRole("textbox", { name: "Tier, row 2" }));
});

test("removing names the row, and `min` holds the last ones in place", () => {
  const view = renderPanel(<Harness initial={[{ name: "a" }, { name: "b" }]} min={1} />);
  fireEvent.click(view.getByRole("button", { name: "Remove row 1" }));
  assert.equal(stored(view.container), "b");
  assert.equal(
    (view.getByRole("button", { name: "Remove row 1" }) as HTMLButtonElement).disabled,
    true,
  );
});

test("`max` stops the add button", () => {
  const view = renderPanel(<Harness initial={[{ name: "a" }]} max={1} />);
  assert.equal(
    (view.getByRole("button", { name: "Add a row" }) as HTMLButtonElement).disabled,
    true,
  );
});

test("no rows says so, and still offers the add", () => {
  const view = renderPanel(<Harness />);
  assert.ok(view.getByText("No rows yet."));
  assert.ok(view.getByRole("button", { name: "Add a row" }));
});

test("read-only keeps the cells focusable and draws neither button", () => {
  const view = renderPanel(<Harness initial={[{ name: "a" }]} readOnly />);
  const cell = view.getByRole("textbox", { name: "Tier, row 1" }) as HTMLInputElement;
  assert.equal(cell.readOnly, true);
  assert.equal(cell.disabled, false);
  assert.equal(view.queryByRole("button"), null);
});

test("disabled switches every cell and both buttons off", () => {
  const view = renderPanel(<Harness initial={[{ name: "a" }]} disabled />);
  assert.equal(
    (view.getByRole("textbox", { name: "Tier, row 1" }) as HTMLInputElement).disabled,
    true,
  );
  for (const button of view.getAllByRole("button")) {
    assert.equal((button as HTMLButtonElement).disabled, true);
  }
});

test("the same text reads in Persian, with the row in Persian digits", () => {
  const view = renderPanel(<Harness initial={[{ name: "a" }]} />, { locale: "fa" });
  assert.ok(view.getByRole("textbox", { name: "Tier، ردیف ۱" }));
});

test("in a narrow box each row is a stack: every field under its column's name, remove at its head", () => {
  const view = renderPanel(<Harness initial={[{ name: "Retail" }]} />);
  const group = view.getByRole("group", { name: /Price tiers/ });
  // Measured on the field's own box, not the window.
  assert.match(group.className, /@container/);
  const input = view.getByRole("textbox", { name: "Tier, row 1" });
  const cell = input.closest("td")!;
  assert.equal(cell.getAttribute("data-label"), "Tier");
  assert.match(cell.className, /@max-xl:before:content-\[attr\(data-label\)\]/);
  assert.match(cell.closest("tr")!.className, /@max-xl:flex-col/);
  const remove = view.getByRole("button", { name: /row 1/ });
  assert.match(remove.closest("td")!.className, /@max-xl:order-first/);
  // The names a screen reader hears are unchanged.
  assert.ok(view.getByRole("textbox", { name: "Tier, row 1" }));
  view.unmount();
});
