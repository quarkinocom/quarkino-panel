"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { useToast } from "@/components/ui/toast";
import { cancelImportJob } from "@/lib/api/generated/quarkino-operations";
import type { Answer } from "@/lib/api/shapes";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { usePage } from "@/lib/pages/PageProvider";

import type { StopRequest } from "./imports";

const DIALOG = {
  preview: "stopPreview",
  best_effort: "stopBest",
  all_or_nothing: "stopAll",
  apply: "stopBest",
} as const;

/** Asks a run to stop, having said what becomes of what it has written so far. */
export function StopDialog({ record, onClose }: CustomDialogProps) {
  const { asked, jobId, name, phase } = record as StopRequest;
  const { perform, reading, t } = usePage();
  const tPages = useTranslations("pages");
  const toast = useToast();
  const dialog = `dialogs.${DIALOG[phase]}`;
  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      tone="danger"
      title={t(`${dialog}.title`, { name })}
      description={phase === "apply" ? reading.words("stop-either") : t(`${dialog}.body`)}
      confirmLabel={t(`${dialog}.confirm.label`)}
      cancelLabel={tPages("cancel")}
      onConfirm={async () => {
        const { cancelled } = (await perform(cancelImportJob, {
          params: { id: jobId },
        })) as Answer<"cancelImportJob">;
        // Nothing of it was running any more: the job says how it ended.
        if (!cancelled) return;
        asked();
        toast({ title: t(`${dialog}.toast`), variant: "success" });
      }}
    />
  );
}
