"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { useToast } from "@/components/ui/toast";
import { deleteForm } from "@/lib/api/generated/quarkino-operations";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { usePage } from "@/lib/pages/PageProvider";

/** The form goes for good, so it asks for the form's own address. */
export function DeleteFormDialog({ record, onClose }: CustomDialogProps) {
  const form = record as { id: string; slug: string; title: string };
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
      title={t("dialogs.delete.title", { name: form.title })}
      description={t("dialogs.delete.body")}
      confirmLabel={t("dialogs.delete.confirm.label")}
      cancelLabel={tPages("cancel")}
      typed={form.slug}
      onConfirm={async () => {
        await perform(deleteForm, { params: { id: form.id } });
        toast({ title: t("dialogs.delete.toast"), variant: "success" });
        // From the form's own page, which is gone with it, back to the list.
        if (params.id) tools.go("list");
      }}
    />
  );
}
