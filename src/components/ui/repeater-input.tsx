"use client";

import { Plus, X } from "lucide-react";
import { useTranslations } from "next-intl";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { FormFieldBoundary, useFormField, useFormFieldLabelId } from "@/components/ui/form-field";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/cn";

/** What a column hands its cell: the row, and the facts the cell must honour. */
export interface RepeaterCell<Row> {
  row: Row;
  /** Zero-based position of the row. */
  index: number;
  /**
   * The cell's own name: the column, then the row, as in «Value, row 2». The
   * control has no visible label of its own (the heading is the label), so
   * this is what names it to a screen reader.
   */
  label: string;
  /** Replace the row. The component writes the new list. */
  update: (next: Row) => void;
  disabled: boolean;
  readOnly: boolean;
  invalid: boolean;
}

export interface RepeaterColumn<Row> {
  key: string;
  /** The column's heading, written by the caller. */
  header: string;
  render: (cell: RepeaterCell<Row>) => React.ReactNode;
}

export interface RepeaterInputProps<Row> {
  value: readonly Row[];
  onChange: (rows: Row[]) => void;
  columns: readonly RepeaterColumn<Row>[];
  /** A new row. Empty rather than a copy of the last: a duplicate nobody edited is a bug. */
  createRow: () => Row;
  /** Rows that cannot be removed. */
  min?: number;
  /** Rows that cannot be added past. */
  max?: number;
  /** The add button's words. Defaults to the panel's own. */
  addLabel?: string;
  /** Draw the column headings. Off, they are still read by a screen reader. */
  headers?: boolean;
  disabled?: boolean;
  /** Shown, not collected: no add, no remove, and the cells are told. */
  readOnly?: boolean;
  invalid?: boolean;
  className?: string;
}

/**
 * Rows of cells, edited in place: a table that grows.
 *
 * A repeater is a *table of inputs*, not a stack of groups: the same few
 * fields down a list, each row a record, the headings said once. It is generic
 * in the row so that a key/value pair, a price tier and a shipping rate are one
 * component with different columns, and it owns only what rows have in common:
 * the add button, the remove button and which of them is offered.
 *
 * **It is one field.** `FormField`'s wiring lands on the wrapping group, and
 * the cells inside are fenced off with `FormFieldBoundary` so none of them
 * claims the field's id; the group is named by the label, and each cell is
 * named by its column and row. `disabled`, `readOnly` and `invalid` cross the
 * fence as props for that reason.
 *
 * Read-only keeps the table and drops the buttons, and removing is held at
 * `min`. A new row takes the focus, so adding by keyboard lands where typing
 * continues. A wide table scrolls inside its frame rather than the page.
 */
export function RepeaterInput<Row>({
  value,
  onChange,
  columns,
  createRow,
  min = 0,
  max,
  addLabel,
  headers = true,
  disabled,
  readOnly = false,
  invalid = false,
  className,
}: RepeaterInputProps<Row>) {
  const t = useTranslations("repeater");
  const field = useFormField({ role: "group" });
  // Said on the inputs and not on the group: `aria-invalid` means nothing on a
  // `group`, and a red message over untouched-looking inputs points nowhere.
  const failed = invalid || field["aria-invalid"] === true;
  const labelId = useFormFieldLabelId();
  const frame = React.useRef<HTMLDivElement>(null);
  const added = React.useRef(false);

  const isDisabled = disabled ?? Boolean(field.disabled);
  const rows = Array.from(value);
  const canAdd = !readOnly && !isDisabled && (max === undefined || rows.length < max);

  // After an add, focus moves into the row that was added. Read off the DOM
  // once the new row exists rather than guessed at from the count.
  React.useEffect(() => {
    if (!added.current) return;
    added.current = false;
    const last = frame.current?.querySelector("tbody tr:last-child");
    last?.querySelector<HTMLElement>("input, textarea, select, button:not([data-remove])")?.focus();
  }, [rows.length]);

  return (
    <div
      id={field.id}
      role="group"
      aria-labelledby={labelId}
      aria-describedby={field["aria-describedby"]}
      // Measured on its own box: a narrow column on a wide screen stacks too.
      className={cn("@container flex w-full min-w-0 flex-col gap-3", className)}
    >
      <FormFieldBoundary>
        {rows.length === 0 ? (
          <p className="text-theme-sm text-foreground-subtle">{t("empty")}</p>
        ) : (
          <div
            ref={frame}
            className={cn(
              // Relative, so what is drawn for a screen reader alone stays inside the frame.
              "rounded-panel border-border relative overflow-x-auto border",
              failed && "border-danger",
            )}
          >
            {/* Below 36rem a row of four or five inputs leaves each a sliver, so
                each row becomes a stack: every field at full width under its
                column's name, the remove button at the row's head. One table
                either way, so focus, order and the names stay as they are. */}
            <Table className="@max-xl:block">
              <TableHeader className={cn("@max-xl:sr-only", !headers && "sr-only")}>
                <TableRow>
                  {columns.map((column) => (
                    <TableHead key={column.key} className="px-2 py-2">
                      {column.header}
                    </TableHead>
                  ))}
                  <TableHead className="w-0 px-2 py-2">
                    <span className="sr-only">{t("actions")}</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className="@max-xl:block">
                {rows.map((row, index) => (
                  <TableRow
                    key={index}
                    className="@max-xl:border-border hover:bg-transparent @max-xl:flex @max-xl:flex-col @max-xl:gap-3 @max-xl:border-b @max-xl:p-3 @max-xl:last:border-b-0"
                  >
                    {columns.map((column) => (
                      <TableCell
                        key={column.key}
                        // The column's name over its field, drawn only when stacked:
                        // the field is named for a screen reader by its own label.
                        data-label={column.header}
                        className={cn(
                          "px-2 py-2 @max-xl:block @max-xl:p-0",
                          headers &&
                            "@max-xl:before:text-theme-xs @max-xl:before:text-foreground-muted @max-xl:before:mb-1 @max-xl:before:block @max-xl:before:content-[attr(data-label)]",
                        )}
                      >
                        {column.render({
                          row,
                          index,
                          label: t("cell", { column: column.header, row: index + 1 }),
                          update: (next) =>
                            onChange(rows.map((current, at) => (at === index ? next : current))),
                          disabled: isDisabled,
                          readOnly,
                          invalid: failed,
                        })}
                      </TableCell>
                    ))}
                    <TableCell className="px-2 py-2 @max-xl:order-first @max-xl:-mb-2 @max-xl:self-end @max-xl:p-0 @max-xl:empty:hidden">
                      {!readOnly && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          data-remove=""
                          className="size-11"
                          disabled={isDisabled || rows.length <= min}
                          aria-label={t("remove", { row: index + 1 })}
                          onClick={() => onChange(rows.filter((_, at) => at !== index))}
                        >
                          <X className="size-4" aria-hidden="true" />
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
        {!readOnly && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="self-start"
            disabled={!canAdd}
            onClick={() => {
              added.current = true;
              onChange([...rows, createRow()]);
            }}
          >
            <Plus className="size-4" aria-hidden="true" />
            {addLabel ?? t("add")}
          </Button>
        )}
      </FormFieldBoundary>
    </div>
  );
}
