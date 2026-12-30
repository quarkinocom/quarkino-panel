"use client";
import { useRouter } from "next/navigation";
import * as React from "react";

import { SkeletonText } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { useListQueryUrl } from "@/hooks/useListQueryUrl";
import { listExporters, requestExport } from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body } from "@/lib/api/shapes";
import { instantsOf } from "@/lib/instant";
import type { CustomDialogProps, RecordSource } from "@/lib/pages/binding";
import { ReadFailure } from "@/lib/pages/blocks";
import { Note } from "@/lib/pages/PageDialogs";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import { DialogForm } from "../orders/DialogForm";
import { chosen, columnsFor, exportFields, type Exporter } from "./export-fields";

/** The audit log's file version: an export of its own list, followed on the jobs page. */
const AUDIT_EXPORTER = "system.audit_logs";
/** The list's filters that the file takes too. */
const FILTERS = ["action", "targetType", "actorId"] as const;
const PAGE = { pageSize: 20 };

const exporters: RecordSource<readonly Exporter[]> = {
  operation: listExporters,
  pick: (answer: Answer<"listExporters">) => answer.exporters ?? [],
};

export function ExportDialog({ onClose }: CustomDialogProps) {
  const { perform, t, reading } = usePage();
  const { words } = reading;
  const toast = useToast();
  const router = useRouter();
  const [{ filters, range }] = useListQueryUrl(PAGE);
  const { record, error, refetch } = useRecord(exporters);
  const exporter = record?.find(({ key }) => key === AUDIT_EXPORTER);
  const id = exporter && !exporter.mayIncludePersonal ? "exportPlain" : "export";

  return (
    <DialogForm
      id={id}
      bindings={exporter ? exportFields(exporter) : {}}
      initial={{ format: "csv", personal: [], reason: "" }}
      onClose={onClose}
      instead={
        exporter ? undefined : error ? (
          <ReadFailure error={error} onRetry={() => void refetch()} />
        ) : record ? (
          <Note tone="info">{words("export-none")}</Note>
        ) : (
          <SkeletonText lines={3} />
        )
      }
      onSubmit={async (values) => {
        const personal = chosen(values);
        const asked = {
          ...Object.fromEntries(
            FILTERS.flatMap((key) => {
              const value = filters?.[key];
              return typeof value === "string" && value ? [[key, value]] : [];
            }),
          ),
          ...instantsOf(range ?? {}),
        };
        const made = (await perform(requestExport, {
          body: {
            definitionKey: AUDIT_EXPORTER,
            format: values.format as Body<"requestExport">["format"],
            columns: columnsFor(exporter!, personal),
            filters: asked,
            ...(personal.length > 0 && { reason: String(values.reason).trim() }),
          } satisfies Body<"requestExport">,
        })) as Answer<"requestExport">;
        toast({ title: t(`dialogs.${id}.toast`), variant: "success" });
        if (made.job?.id) router.push(`/data/exports/jobs/${encodeURIComponent(made.job.id)}`);
        else onClose();
      }}
    >
      {filters?.targetId ? <Note tone="warning">{words("export-every-record")}</Note> : null}
    </DialogForm>
  );
}
