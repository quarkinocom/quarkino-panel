"use client";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import * as React from "react";

import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { useToast } from "@/components/ui/toast";
import { requestExport } from "@/lib/api/generated/quarkino-operations";
import type { Answer } from "@/lib/api/shapes";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { usePage } from "@/lib/pages/PageProvider";

/** The audit log's file version: an export of its own list, followed on the jobs page. */
export const AUDIT_EXPORTER = "system.audit_logs";

export function ExportDialog({ onClose }: CustomDialogProps) {
  const { perform, t, reading } = usePage();
  const tPages = useTranslations("pages");
  const toast = useToast();
  const router = useRouter();
  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={t("dialogs.export.title")}
      description={
        <>
          {t("dialogs.export.body")}
          <span className="text-foreground mt-3 block">{reading.words("export-note")}</span>
        </>
      }
      confirmLabel={t("dialogs.export.confirm.label")}
      cancelLabel={tPages("cancel")}
      onConfirm={async () => {
        const made = (await perform(requestExport, {
          body: { definitionKey: AUDIT_EXPORTER },
        })) as Answer<"requestExport">;
        toast({ title: t("dialogs.export.toast"), variant: "success" });
        const id = made.job?.id;
        if (id) router.push(`/data/exports/jobs/${encodeURIComponent(id)}`);
      }}
    />
  );
}
