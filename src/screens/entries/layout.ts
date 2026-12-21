import type { Answer, Body } from "@/lib/api/shapes";
import type { Chip, FieldBindings, FieldChoice, Reading } from "@/lib/pages/binding";

import { excerpt } from "./content";
import type { Entry } from "./entries";

export type Layout = Answer<"listEntryRows">;
type RawRow = Layout["rows"][number];
export type Shape = RawRow["shape"];
export type Block = NonNullable<Entry["blocks"]>[number];

/** Every shape the server has, by its columns' widths out of twelve. */
export const SHAPES: readonly Shape[] = [
  "12",
  "6-6",
  "4-4-4",
  "3-3-3-3",
  "8-4",
  "4-8",
  "9-3",
  "3-9",
];
export const shapeName = (shape: Shape, { words }: Reading) => words(`shape-${shape}`);

export interface PlacedRow extends RawRow {
  /** Its place among the rows beside it, from one. */
  number: number;
  /** For a row inside a block: the number of the row that block is in. */
  outer?: number;
  /** The rows beside it, in their order. */
  siblings: readonly string[];
  /** The version of the layout it was read in. */
  version: string;
}

export interface PlacedColumn {
  id: string;
  number: number;
  row: PlacedRow;
  blockIds: readonly string[];
}

export interface PlacedBlock {
  id: string;
  /** `undefined` where the entry's own answer is older than the layout's. */
  block: Block | undefined;
  column: PlacedColumn;
  /** Its place in its column, from zero. */
  index: number;
  /** Every column of the page: where it may go. */
  columns: readonly PlacedColumn[];
  version: string;
}

/** The rows as they are read down the page, each inner one after the row it is in. */
export function placedRows({ rows, version }: Layout): PlacedRow[] {
  const out: PlacedRow[] = [];
  const under = (parent: string | null, outer?: number) => {
    const beside = rows
      .filter(({ parentBlockId }) => (parentBlockId ?? null) === parent)
      .toSorted((a, b) => a.sortOrder - b.sortOrder);
    const siblings = beside.map(({ id }) => id);
    beside.forEach((row, index) => {
      const number = index + 1;
      out.push({ ...row, number, outer, siblings, version });
      for (const { blockIds } of inOrder(row))
        for (const blockId of blockIds) under(blockId, outer ?? number);
    });
  };
  under(null);
  return out;
}

const inOrder = ({ columns }: RawRow) => columns.toSorted((a, b) => a.sortOrder - b.sortOrder);

export const placedColumns = (rows: readonly PlacedRow[]): PlacedColumn[] =>
  rows.flatMap((row) =>
    inOrder(row).map(({ id, blockIds }, index) => ({ id, blockIds, row, number: index + 1 })),
  );

export function blocksOf(
  column: PlacedColumn,
  columns: readonly PlacedColumn[],
  blocks: readonly Block[] = [],
): PlacedBlock[] {
  return column.blockIds.map((id, index) => ({
    id,
    index,
    column,
    columns,
    block: blocks.find((block) => block.id === id),
    version: column.row.version,
  }));
}

export const rowName = ({ number, outer }: PlacedRow, { words }: Reading) =>
  outer === undefined ? words("row", { number }) : words("inner-row", { number, outer });
export const columnName = ({ number, row }: PlacedColumn, reading: Reading) =>
  reading.words("column-of", { place: rowName(row, reading), number });
export const countIn = ({ columns }: Pick<RawRow, "columns">) =>
  columns.reduce((sum, { blockIds }) => sum + blockIds.length, 0);

/** The first words a block says, which is how two of one type are told apart. */
export function firstWords(block: Block | undefined): string | null {
  const said = Object.values(block?.data ?? {}).find(
    (value) => typeof value === "string" && /\s|\p{L}{3}/u.test(value),
  );
  return said === undefined ? null : excerpt(said as string, 60);
}

export function shownChips(block: Block | undefined, { words }: Reading): Chip[] {
  if (!block) return [];
  const timed = Boolean(block.visibleFrom ?? block.visibleUntil);
  const chips: Chip[] = [
    ...(timed ? [{ label: words("timed"), tone: "info" as const }] : []),
    ...(block.requiresEntitlement
      ? [{ label: words("members-only"), tone: "progress" as const }]
      : []),
  ];
  return chips.length > 0 ? chips : [{ label: words("always"), tone: "success" }];
}

/* ---- Moves -------------------------------------------------------------- */

/** One place up among the rows beside it. */
export function rowUp({
  id,
  number,
  siblings,
  parentBlockId,
  version,
}: PlacedRow): Body<"reorderEntryRows"> {
  const rowIds = siblings.filter((one) => one !== id);
  rowIds.splice(number - 2, 0, id);
  return { rowIds, parentBlockId: parentBlockId ?? null, expectedVersion: version };
}

/** One place up in its own column. The columns nobody touched are not sent. */
export function blockUp({ id, index, column, version }: PlacedBlock): Body<"arrangeEntryLayout"> {
  const blockIds = column.blockIds.filter((one) => one !== id);
  blockIds.splice(index - 1, 0, id);
  return { columns: [{ columnId: column.id, blockIds }], expectedVersion: version };
}

/** To the foot of another column. Both ends are sent. */
export function blockTo(
  { id, column, columns, version }: PlacedBlock,
  columnId: string,
): Body<"arrangeEntryLayout"> {
  const to = columns.find((one) => one.id === columnId);
  return {
    columns: [
      { columnId: column.id, blockIds: column.blockIds.filter((one) => one !== id) },
      { columnId, blockIds: [...(to?.blockIds ?? []), id] },
    ],
    expectedVersion: version,
  };
}

/* ---- Choices ------------------------------------------------------------ */

export const rowFields = (holders: FieldChoice[]): FieldBindings => ({
  shape: {
    name: "shape",
    options: (reading) => SHAPES.map((value) => ({ value, label: shapeName(value, reading) })),
  },
  in: {
    name: "parentBlockId",
    errors: ["layout.block_type_not_a_container", "layout.nesting_too_deep"],
    options: () => holders,
  },
});

export const moveFields = ({ id: own, column: here, columns }: PlacedBlock): FieldBindings => ({
  column: {
    name: "columnId",
    options: (reading) =>
      columns
        // Not where it is, and not inside itself.
        .filter(({ id, row }) => id !== here.id && row.parentBlockId !== own)
        .map((column) => ({ value: column.id, label: columnName(column, reading) })),
  },
});

/** `there` are the rows to copy from, and `here` those to put one between. */
export const copyFields = (
  there: readonly PlacedRow[],
  here: readonly PlacedRow[],
): FieldBindings => ({
  row: {
    name: "sourceRowId",
    options: (reading) =>
      there.map((row) => ({
        value: row.id,
        label: reading.words("row-with", {
          place: rowName(row, reading),
          shape: shapeName(row.shape, reading),
          count: countIn(row),
        }),
      })),
  },
  pos: {
    name: "position",
    options: (reading) => [
      { value: "0", label: reading.words("at-start") },
      ...here.map((row) => ({
        value: String(row.number),
        label: reading.words("after-row", { place: rowName(row, reading) }),
      })),
    ],
  },
});
