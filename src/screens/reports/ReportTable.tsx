"use client";
import * as React from "react";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableScroll,
} from "@/components/ui/table";
import { Cell } from "@/lib/pages/cells";
import { usePage } from "@/lib/pages/PageProvider";

import { isNumeric, valueOf, type Column } from "./reports";

type Line = Readonly<Record<string, unknown>>;

/** Rows by columns the server names, for a report and for the records behind one of its figures. */
export function ReportTable({
  label,
  columns,
  rows,
  calendar,
  wrap,
}: {
  label: string;
  columns: readonly Column[];
  rows: readonly Line[];
  /** What the rows' periods are counted in. */
  calendar?: string;
  /** Puts something around one figure: a button that opens it. */
  wrap?: (column: Column, row: Line, shown: string, cell: React.ReactNode) => React.ReactNode;
}) {
  const { reading } = usePage();
  return (
    <TableScroll label={label}>
      <Table aria-label={label}>
        <TableHeader>
          <TableRow>
            {columns.map((column) => (
              <TableHead key={column.key} numeric={isNumeric(column)}>
                <bdi>{column.label ?? column.key}</bdi>
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row, index) => (
            <TableRow key={index}>
              {columns.map((column) => {
                const value = valueOf(column, row, reading, calendar);
                const cell = (
                  <Cell
                    kind={
                      column.type === "money" ? "money" : column.type === "date" ? "date" : "text"
                    }
                    value={value}
                  />
                );
                return (
                  <TableCell key={column.key} numeric={isNumeric(column)}>
                    {wrap ? wrap(column, row, String(value ?? ""), cell) : cell}
                  </TableCell>
                );
              })}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableScroll>
  );
}
