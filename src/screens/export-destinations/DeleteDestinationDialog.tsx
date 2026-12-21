"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { useToast } from "@/components/ui/toast";
import { deleteExportDestination } from "@/lib/api/generated/quarkino-operations";
import type { Answer } from "@/lib/api/shapes";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { usePage } from "@/lib/pages/PageProvider";

/**
 * Deleting from the destination's own page. The server refuses while a schedule
 * still delivers here and names how many, which the dialog then shows.
 */
export function DeleteDestinationDialog({ record, onClose }: CustomDialogProps) {
  const destination = record as NonNullable<Answer<"getExportDestination">["destination"]>;
  const { perform, t, tools } = usePage();
  const tPages = useTranslations("pages");
  const toast = useToast();
  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      tone="danger"
      title={t("dialogs.deleteInUse.title", { name: destination.label ?? "" })}
      description={t("dialogs.deleteInUse.body")}
      confirmLabel={t("dialogs.deleteInUse.confirm.label")}
      cancelLabel={tPages("cancel")}
      onConfirm={async () => {
        await perform(deleteExportDestination, { params: { id: destination.id! } });
        toast({ title: t("dialogs.deleteInUse.toast"), variant: "success" });
        tools.go("list");
      }}
    />
  );
}
