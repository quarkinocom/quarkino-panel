"use client";
import * as React from "react";

import { configText } from "@/components/fields/options";
import { NumberInput } from "@/components/ui/number-input";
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
  /** For a `text` cell: what its value must match, where it has one. */
  pattern?: string;
  /**
   * For a `text` cell: the most it holds in bytes of UTF-8, which is how a
   * destination that stores bytes counts — a Persian letter is two of them.
   */
  maxBytes?: number;
  /**
   * A regular expression source: a value it finds anything in is not held to
   * `maxBytes`, because what it stands for is filled in later and only then
   * has a length.
   */
  maxBytesUnless?: string;
  /** The cell is filled in on every row that has anything in it. */
  required?: boolean;
  /** No two rows hold the same value in this cell. */
  unique?: boolean;
  /** Left empty on a row whose cell of this name holds a value. */
  apartFrom?: string;
  /** Not offered on a row like this one, and what it held is not looked at. */
  absentOn?(row: RowValue): boolean;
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

const blank = (value: unknown) => value === undefined || value === null || value === "";

/** A row with nothing typed in it, which a binding leaves out of what it sends. */
export const isBlankRow = (row: RowValue) => Object.values(row).every(blank);

/** Whether one cell holds what its column takes. A row with nothing in it is no answer. */
function cellIsValid(column: RowsColumn, value: unknown): boolean {
  if (blank(value)) return column.required !== true;
  if (column.kind === "number") {
    return (
      typeof value === "number" &&
      (column.min === undefined || value >= column.min) &&
      (column.max === undefined || value <= column.max)
    );
  }
  if (column.kind === "text" && column.pattern) {
    if (!(typeof value === "string" && new RegExp(column.pattern).test(value.trim()))) return false;
  }
  if (column.kind === "text" && column.maxBytes !== undefined && typeof value === "string") {
    const later =
      column.maxBytesUnless !== undefined && new RegExp(column.maxBytesUnless).test(value);
    if (!later && new TextEncoder().encode(value).length > column.maxBytes) return false;
  }
  return true;
}

/**
 * `rows-invalid` while a row that has anything in it holds what its column does
 * not take, and `duplicate-keys` while two rows hold the same value where a
 * column wants each one once.
 */
export function validateRows(value: RowValue[], field: Pick<FieldMetadata, "config">) {
  const { columns = [] } = configOf(field as FieldMetadata);
  const filled = (isRows(value) ? value : []).filter((row) => !isBlankRow(row));
  const repeated = columns.some(({ name, unique }) => {
    if (!unique) return false;
    const held = filled.flatMap((row) => (blank(row[name]) ? [] : [String(row[name]).trim()]));
    return new Set(held).size !== held.length;
  });
  if (repeated) return { key: "duplicate-keys" };
  const wrong = (isRows(value) ? value : []).some(
    (row) =>
      !isBlankRow(row) &&
      columns.some(
        (column) =>
          !column.absentOn?.(row) &&
          (!cellIsValid(column, row[column.name]) ||
            (column.apartFrom !== undefined &&
              !blank(row[column.name]) &&
              !blank(row[column.apartFrom]))),
      ),
  );
  const own = field.config?.patternMessage;
  if (!wrong) return null;
  return typeof own === "string"
    ? { key: "pattern-shape", values: { shape: own } }
    : { key: "rows-invalid" };
}

export const configOf = (field: FieldMetadata) => (field.config?.rows ?? {}) as Partial<RowsConfig>;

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
