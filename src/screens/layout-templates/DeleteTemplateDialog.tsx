"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { useToast } from "@/components/ui/toast";
import { deleteLayoutTemplate } from "@/lib/api/generated/quarkino-operations";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { usePage } from "@/lib/pages/PageProvider";

/** The template goes for good, so it asks for its own key. */
export function DeleteTemplateDialog({ record, onClose }: CustomDialogProps) {
  const template = record as { id: string; key: string; name: string };
  const { params, perform, t, tools } = usePage();
  const tPages = useTranslations("pages");
  const toast = useToast();
  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      tone="danger"
      title={t("dialogs.delete.title", { name: template.name })}
      description={t("dialogs.delete.body")}
      confirmLabel={t("dialogs.delete.confirm.label")}
      cancelLabel={tPages("cancel")}
      typed={template.key}
      onConfirm={async () => {
        await perform(deleteLayoutTemplate, { params: { id: template.id } });
        toast({ title: t("dialogs.delete.toast"), variant: "success" });
        // On its own page there is nothing left to read.
        if (params.id === template.id) tools.go("list");
      }}
    />
  );
}
