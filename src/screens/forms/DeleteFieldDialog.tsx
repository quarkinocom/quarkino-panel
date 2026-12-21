"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { useToast } from "@/components/ui/toast";
import { deleteFormField } from "@/lib/api/generated/quarkino-operations";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { usePage } from "@/lib/pages/PageProvider";

/** The question goes for good, so it asks for its own key. */
export function DeleteFieldDialog({ record, onClose }: CustomDialogProps) {
  const field = record as { id: string; key: string; label: string };
  const { perform, t } = usePage();
  const tPages = useTranslations("pages");
  const toast = useToast();
  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      tone="danger"
      title={t("dialogs.deleteField.title", { name: field.label })}
      description={
        <>
          {t("dialogs.deleteField.body")}
          <span className="text-foreground mt-3 block">
            {t("dialogs.deleteField.callout.body")}
          </span>
        </>
      }
      confirmLabel={t("dialogs.deleteField.confirm.label")}
      cancelLabel={tPages("cancel")}
      typed={field.key}
      onConfirm={async () => {
        await perform(deleteFormField, { params: { id: field.id } });
        toast({ title: t("dialogs.deleteField.toast"), variant: "success" });
      }}
    />
  );
}
