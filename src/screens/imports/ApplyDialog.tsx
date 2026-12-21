"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { Alert } from "@/components/ui/alert";
import { applyImportJob } from "@/lib/api/generated/quarkino-operations";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { usePage } from "@/lib/pages/PageProvider";

import type { Applied, ApplyRequest } from "./imports";

/**
 * The last step, and the one nothing undoes: it states what will be written
 * from the preview that was read, and waits for the word.
 */
export function ApplyDialog({ record, onClose }: CustomDialogProps) {
  const request = record as ApplyRequest;
  const { perform, t, reading } = usePage();
  const tPages = useTranslations("pages");
  const { words } = reading;
  const { counts } = request;
  const n = (value: number) => ({ n: value });
  const lines = [
    words("apply-created", n(counts.create)),
    words("apply-updated", n(counts.update)),
    words("apply-skipped", n(counts.skip)),
    ...(counts.error > 0 ? [words("apply-errors", n(counts.error))] : []),
  ];
  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      tone="danger"
      title={t("dialogs.apply.title")}
      description={words(request.mode === "best_effort" ? "best-effort" : "all-or-nothing")}
      confirmLabel={t("dialogs.apply.confirm.label")}
      cancelLabel={tPages("cancel")}
      typed={words("apply")}
      onConfirm={async () => {
        const answer = (await perform(applyImportJob, {
          params: { id: request.jobId },
          body: { previewToken: request.previewToken, mode: request.mode },
        })) as Applied;
        request.done(answer);
      }}
    >
      <div className="flex flex-col gap-3">
        <p className="text-foreground font-medium">{words("apply-dry-title")}</p>
        <ul className="list-disc ps-5">
          {lines.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
        {request.mode === "all_or_nothing" && counts.error > 0 && (
          <Alert
            variant="warning"
            title={words("apply-nothing-title")}
            message={words("apply-nothing")}
          />
        )}
        <Alert
          variant="warning"
          title={words("apply-warn-title")}
          message={t("dialogs.apply.callout.body")}
        />
      </div>
    </ConfirmDialog>
  );
}
