"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { useToast } from "@/components/ui/toast";
import { isAppError } from "@/lib/api/app-error";
import { deleteForm } from "@/lib/api/generated/quarkino-operations";
import type { CustomDialogProps, Refusal } from "@/lib/pages/binding";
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
        try {
          await perform(deleteForm, { params: { id: form.id } });
        } catch (error) {
          if (!isAppError(error) || error.key !== "form.form_has_submissions") throw error;
          tools.open(
            "hasLeads",
            { error, record: form } satisfies Refusal<typeof form>,
            form.title,
          );
          return;
        }
        toast({ title: t("dialogs.delete.toast"), variant: "success" });
        // From the form's own page, which is gone with it, back to the list.
        if (params.id) tools.go("list");
      }}
    />
  );
}
