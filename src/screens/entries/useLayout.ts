"use client";
import * as React from "react";

import { listContentTypes, listEntryRows } from "@/lib/api/generated/quarkino-operations";
import type { ChoiceSource } from "@/lib/pages/binding";
import { useChoices } from "@/lib/pages/choices";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import { thisEntry, type TypeRow } from "./entries";
import { blocksOf, firstWords, placedColumns, placedRows, type Block, type Layout } from "./layout";

const layoutOf = { operation: listEntryRows };

/** The types a block can be of. Every one the instance still uses. */
const blockTypes: ChoiceSource = {
  operation: listContentTypes,
  choice: ({ id, key, name, kind, isActive }: TypeRow) =>
    kind === "BLOCK" && isActive !== false ? { value: id!, label: name ?? key! } : null,
};
const ASKED = [{ id: "types", choices: blockTypes }];

/** The page's rows, with its blocks in them and what each is called. */
export function useLayout() {
  const { reading } = usePage();
  const layout = useRecord<Layout>(layoutOf);
  const entry = useRecord(thisEntry);
  const { byId } = useChoices(ASKED);
  const types = byId.types ?? [];
  const blocks = entry.record?.blocks;

  const placed = React.useMemo(() => {
    const rows = layout.record ? placedRows(layout.record) : [];
    const columns = placedColumns(rows);
    return {
      rows,
      columns,
      blocks: columns.flatMap((column) => blocksOf(column, columns, blocks)),
    };
  }, [layout.record, blocks]);

  const typeOf = (block: Block | undefined) =>
    types.find(({ value }) => value === block?.blockTypeId)?.label ??
    reading.words("unknown-block");
  /** Its type, and its first words where it has some. */
  const nameOf = (block: Block | undefined) => {
    const words = firstWords(block);
    return words ? reading.words("block-of", { type: typeOf(block), words }) : typeOf(block);
  };

  return {
    ...placed,
    version: layout.record?.version,
    types,
    typeOf,
    nameOf,
    ready: layout.record !== undefined && entry.record !== undefined,
    error: layout.error ?? entry.error,
    refetch: () => {
      void layout.refetch();
      void entry.refetch();
    },
  };
}
