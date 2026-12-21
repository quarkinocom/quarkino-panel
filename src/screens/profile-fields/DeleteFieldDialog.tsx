"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { useToast } from "@/components/ui/toast";
import { deleteProfileField } from "@/lib/api/generated/quarkino-operations";
import type { Row } from "@/lib/api/shapes";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { usePage } from "@/lib/pages/PageProvider";

/**
 * Deletes a question for good. The design's button only switches one off, because its
 * sample has answers. Whether one has is the server's to say: it refuses, in this dialog.
 */
export function DeleteFieldDialog({ record, onClose }: CustomDialogProps) {
  const { id = "", label = "" } = record as Row<"listProfileFields", "fields">;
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
      title={t("dialogs.delete.title", { name: label })}
      description={t("dialogs.delete.body")}
      confirmLabel={t("dialogs.delete.confirm.label")}
      cancelLabel={tPages("cancel")}
      onConfirm={async () => {
        await perform(deleteProfileField, { params: { id } });
        toast({ title: t("dialogs.delete.toast"), variant: "success" });
      }}
    />
  );
}
