"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { useToast } from "@/components/ui/toast";
import { deactivateProfileField } from "@/lib/api/generated/quarkino-operations";
import type { CustomDialogProps, Refusal } from "@/lib/pages/binding";
import { usePage } from "@/lib/pages/PageProvider";

import { idOf, nameOf, type Field } from "./fields";

const isRefusal = (record: unknown): record is Refusal<Field> =>
  typeof record === "object" && record !== null && "error" in record;

/** A question with answers is not deleted. What can be done to it is offered instead. */
export function AnsweredFieldDialog({ record, onClose }: CustomDialogProps) {
  const refused = isRefusal(record) ? record : null;
  const field = refused ? refused.record : (record as Field);
  const { config, params, perform, t, tools } = usePage();
  const tPages = useTranslations("pages");
  const toast = useToast();
  const dialog = config.dialogs.delete!;
  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      tone="danger"
      title={t(dialog.title, { name: nameOf(field) })}
      description={refused?.error.message ?? t(dialog.body!, { count: field.answerCount ?? 0 })}
      confirmLabel={t(dialog.confirm.label)}
      cancelLabel={tPages("cancel")}
      onConfirm={async () => {
        await perform(deactivateProfileField, { params: { id: idOf(field) } });
        toast({ title: t(dialog.toast!), variant: "success" });
        // The edit form was opened on the field as it was before this.
        if (params.id) tools.go("list");
      }}
    />
  );
}
