"use client";
import { useRouter } from "next/navigation";
import type * as React from "react";

import { SkeletonText } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { listExporters, requestExport } from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body } from "@/lib/api/shapes";
import type { RecordSource } from "@/lib/pages/binding";
import { ReadFailure } from "@/lib/pages/blocks";
import { Note } from "@/lib/pages/PageDialogs";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import { DialogForm } from "../orders/DialogForm";
import { chosen, columnsFor, exportFields, plainColumns, type Exporter } from "./export-fields";

const exporters: RecordSource<readonly Exporter[]> = {
  operation: listExporters,
  pick: (answer: Answer<"listExporters">) => answer.exporters ?? [],
};

/**
 * A list as a file, by the exporter the server has for it. Its page lists the two
 * export operations and has the word `export-none`; the file is followed on the
 * jobs page.
 */
export function ListExportDialog({
  exporter: key,
  dialog,
  filters,
  onClose,
  children,
}: {
  /** The exporter's key on the server. */
  exporter: string;
  /** The config's dialog, which may differ for who may not take personal data out. */
  dialog: (mayIncludePersonal: boolean) => string;
  /** What the list shows now, as the exporter takes it. */
  filters: Record<string, unknown>;
  onClose: () => void;
  children?: React.ReactNode;
}) {
  const { perform, t, reading } = usePage();
  const toast = useToast();
  const router = useRouter();
  const { record, error, refetch } = useRecord(exporters);
  const exporter = record?.find((one) => one.key === key);
  const id = dialog(exporter?.mayIncludePersonal !== false);

  return (
    <DialogForm
      id={id}
      bindings={exporter ? exportFields(exporter) : {}}
      initial={{
        format: "csv",
        columns: exporter ? plainColumns(exporter) : [],
        personal: [],
        reason: "",
      }}
      onClose={onClose}
      instead={
        exporter ? undefined : error ? (
          <ReadFailure error={error} onRetry={() => void refetch()} />
        ) : record ? (
          <Note tone="info">{reading.words("export-none")}</Note>
        ) : (
          <SkeletonText lines={3} />
        )
      }
      onSubmit={async (values) => {
        const made = (await perform(requestExport, {
          body: {
            definitionKey: key,
            format: values.format as Body<"requestExport">["format"],
            columns: columnsFor(exporter!, values),
            filters: filters as Record<string, string>,
            // Refused where no personal column is asked for.
            ...(chosen(values).length > 0 && { reason: String(values.reason).trim() }),
          } satisfies Body<"requestExport">,
        })) as Answer<"requestExport">;
        toast({ title: t(`dialogs.${id}.toast`), variant: "success" });
        if (made.job?.id) router.push(`/data/exports/jobs/${encodeURIComponent(made.job.id)}`);
        else onClose();
      }}
    >
      {children}
    </DialogForm>
  );
}
