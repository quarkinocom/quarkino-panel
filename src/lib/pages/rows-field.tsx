"use client";
import * as React from "react";

import { asText, configText } from "@/components/fields/options";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { NumberInput } from "@/components/ui/number-input";
import { RepeaterInput, type RepeaterCell } from "@/components/ui/repeater-input";
import type { FieldControlProps } from "@/lib/forms/registry";
import type { FieldMetadata } from "@/lib/forms/types";

import type { FieldChoice } from "./binding";

/** One row, by the request's own property names. */
export type RowValue = Readonly<Record<string, unknown>>;

/** A column as the control reads it: the config's words and the binding's shape. */
export interface RowsColumn {
  name: string;
  header: string;
  kind: "text" | "number" | "check" | "select";
  ltr?: boolean;
  min?: number;
  max?: number;
  options?: readonly FieldChoice[];
}

export interface RowsConfig {
  columns: readonly RowsColumn[];
  newRow: RowValue;
  add?: string;
  min?: number;
  max?: number;
}

export const isRows = (value: unknown): value is RowValue[] => Array.isArray(value);

const configOf = (field: FieldMetadata) => (field.config?.rows ?? {}) as Partial<RowsConfig>;

function RowCell({ column, cell }: { column: RowsColumn; cell: RepeaterCell<RowValue> }) {
  const { name, kind } = column;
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

/**
 * An amount as a person says it: 12.50 and not 1250. The binding turns it into
 * the smallest unit with `majorToMinorUnits` once it knows the currency, which
 * another field of the same form may be choosing.
 */
export function MoneyField({
  field,
  value,
  onChange,
  onBlur,
  disabled,
}: FieldControlProps<number | null>) {
  const bound = (key: string) => {
    const raw = field.config?.[key];
    return typeof raw === "number" ? raw : undefined;
  };
  return (
    <NumberInput
      value={typeof value === "number" ? value : null}
      onChange={onChange}
      onBlur={onBlur}
      min={bound("min") ?? 0}
      max={bound("max")}
      controls={false}
      words
      unit={configText(field, "unit")}
      disabled={disabled}
      readOnly={field.readOnly}
    />
  );
}
