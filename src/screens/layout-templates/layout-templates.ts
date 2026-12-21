import type { Answer } from "@/lib/api/shapes";

export type Template = NonNullable<Answer<"getLayoutTemplate">["template"]>;

export const SHAPES = ["12", "6-6", "4-4-4", "3-3-3-3", "8-4", "4-8", "9-3", "3-9"] as const;
export type Shape = (typeof SHAPES)[number];

/** How many blocks a template holds, whatever column they are in. */
export const blocksIn = ({ rows }: Pick<Template, "rows">): number =>
  rows.reduce(
    (sum, row) => sum + row.columns.reduce((inRow, column) => inRow + column.blocks.length, 0),
    0,
  );
