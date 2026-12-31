"use client";
import * as React from "react";

import { asText } from "@/components/fields/options";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { NumberInput } from "@/components/ui/number-input";
import { RepeaterInput, type RepeaterCell } from "@/components/ui/repeater-input";
import type { FieldControlProps } from "@/lib/forms/registry";

import { configOf, isRows, type RowsColumn, type RowValue } from "./rows-field";

function RowCell({ column, cell }: { column: RowsColumn; cell: RepeaterCell<RowValue> }) {
  const { name, kind } = column;
  if (column.absentOn?.(cell.row)) {
    return (
      <span aria-hidden="true" className="text-foreground-subtle">
        —
      </span>
    );
  }
  const value = cell.row[name];
  const set = (next: unknown) => cell.update({ ...cell.row, [name]: next });
  const shared = {
    "aria-label": cell.label,
    "aria-invalid": cell.invalid || undefined,
    disabled: cell.disabled,
  };
  if (kind === "check") {
    return (
      <Checkbox
        {...shared}
        disabled={cell.disabled || cell.readOnly}
        checked={value === true}
        onCheckedChange={(checked) => set(checked === true)}
      />
    );
  }
  if (kind === "number") {
    return (
      <NumberInput
        {...shared}
        readOnly={cell.readOnly}
        controls={false}
        min={column.min}
        max={column.max}
        value={typeof value === "number" ? value : null}
        onChange={set}
      />
    );
  }
  if (kind === "select") {
    const options = column.options ?? [];
    if (cell.readOnly) {
      const chosen = options.find((option) => option.value === asText(value));
      return <Input {...shared} readOnly value={chosen?.label ?? asText(value)} />;
    }
    return (
      <NativeSelect {...shared} value={asText(value)} onChange={(event) => set(event.target.value)}>
        <option value="" />
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </NativeSelect>
    );
  }
  return (
    <Input
      {...shared}
      type="text"
      dir={column.ltr ? "ltr" : undefined}
      spellCheck={column.ltr ? false : undefined}
      readOnly={cell.readOnly}
      value={asText(value)}
      onChange={(event) => set(event.target.value)}
    />
  );
}

/** A list of small records, each a row: the parts of a tax, the buttons of a message. */
export function RowsField({ field, value, onChange, disabled }: FieldControlProps<RowValue[]>) {
  const { columns = [], newRow = {}, add, min, max } = configOf(field);
  return (
    <RepeaterInput<RowValue>
      value={isRows(value) ? value : []}
      onChange={onChange}
      createRow={() => newRow}
      addLabel={add}
      min={min}
      max={max}
      disabled={disabled}
      readOnly={field.readOnly}
      columns={columns.map((column) => ({
        key: column.name,
        header: column.header,
        render: (cell) => <RowCell column={column} cell={cell} />,
      }))}
    />
  );
}
