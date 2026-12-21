"use client";
import * as React from "react";

import { FormField } from "@/components/ui/form-field";
import { ReferencePicker } from "@/components/ui/reference-picker";
import { SkeletonText } from "@/components/ui/skeleton";
import { listEntryRows } from "@/lib/api/generated/quarkino-operations";
import type { Body } from "@/lib/api/shapes";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { ReadFailure } from "@/lib/pages/blocks";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import { DialogForm } from "./DialogForm";
import type { Entry } from "./entries";
import {
  blockTo,
  columnName,
  copyFields,
  moveFields,
  placedRows,
  rowFields,
  type Layout,
  type PlacedBlock,
} from "./layout";
import { useContentServices } from "./useContentServices";
import { useLayout } from "./useLayout";

/** The dialog waits for the page's own layout, which says what there is to choose. */
function Waiting({ layout }: { layout: ReturnType<typeof useLayout> }) {
  if (layout.ready) return null;
  return layout.error ? (
    <ReadFailure error={layout.error} onRetry={layout.refetch} />
  ) : (
    <SkeletonText lines={3} />
  );
}

export function AddRowDialog({ onClose }: CustomDialogProps) {
  const { reading } = usePage();
  const layout = useLayout();
  return (
    <DialogForm
      id="addRow"
      ready={layout.ready}
      onClose={onClose}
      initial={{ shape: "12" }}
      bindings={rowFields(
        // The server says which types may hold rows, and only when one is chosen.
        layout.blocks
          .filter(({ column }) => column.row.outer === undefined)
          .map(({ id, block, column }) => ({
            value: id,
            label: `${layout.nameOf(block)} · ${columnName(column, reading)}`,
          })),
      )}
      request={({ shape, parentBlockId }) => ({
        body: {
          shape: shape as Body<"addEntryRow">["shape"],
          ...(parentBlockId ? { parentBlockId: String(parentBlockId) } : {}),
        } satisfies Body<"addEntryRow">,
      })}
    >
      <Waiting layout={layout} />
    </DialogForm>
  );
}

export function MoveBlockDialog({ record, onClose }: CustomDialogProps) {
  const placed = record as PlacedBlock;
  return (
    <DialogForm
      id="moveBlock"
      onClose={onClose}
      bindings={moveFields(placed)}
      request={({ columnId }) => ({ body: blockTo(placed, String(columnId)) })}
    />
  );
}

/** A page first, and then one of its rows: the server lists them page by page. */
export function CopyRowDialog({ record, onClose }: CustomDialogProps) {
  const { config, t } = usePage();
  const entry = record as Entry;
  const here = useLayout();
  const { search } = useContentServices();
  const [page, setPage] = React.useState<string | null>(null);
  const there = useRecord<Layout>(
    page ? { operation: listEntryRows, params: () => ({ id: page }) } : undefined,
  );
  const pageField = config.dialogs.copyRow!.fields!.find(({ id }) => id === "page")!;
  const own = here.rows.filter(({ outer }) => outer === undefined);
  const rows = there.record ? placedRows(there.record) : [];

  return (
    <DialogForm
      id="copyRow"
      formKey={page}
      ready={here.ready && there.record !== undefined}
      onClose={onClose}
      bindings={copyFields(rows, own)}
      request={({ sourceRowId, position }) => ({
        body: {
          sourceRowId: String(sourceRowId),
          version: here.version!,
          // Nothing chosen is the foot of the page.
          ...(position ? { position: Number(position) } : {}),
        } satisfies Body<"copyEntryRow">,
      })}
    >
      <Waiting layout={here} />
      <FormField label={t(pageField.label)} required>
        <ReferencePicker
          fetcher={async (asked) =>
            (await search!({ resource: "", ...asked })).filter(({ value }) => value !== entry.id)
          }
          selected={[]}
          value={page}
          onValueChange={setPage}
        />
      </FormField>
      {page && !there.record && there.error && (
        <ReadFailure error={there.error} onRetry={() => void there.refetch()} />
      )}
      {page && !there.record && !there.error && <SkeletonText lines={2} />}
    </DialogForm>
  );
}
