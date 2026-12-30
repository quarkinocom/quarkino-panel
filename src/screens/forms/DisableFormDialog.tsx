"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { useToast } from "@/components/ui/toast";
import { getForm, updateForm } from "@/lib/api/generated/quarkino-operations";
import type { Body } from "@/lib/api/shapes";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { usePage } from "@/lib/pages/PageProvider";

import type { Listed } from "./forms";
import { UsesOf } from "./FormUses";

/** Closes a form's public address, once the operator has seen what asks for the form. */
export function DisableFormDialog({ record, onClose }: CustomDialogProps) {
  const form = record as Listed;
  const { offered, params, perform, t } = usePage();
  const tPages = useTranslations("pages");
  const toast = useToast();
  const id = form.id ?? params.id ?? "";
  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={t("dialogs.disableUsed.title", { name: form.title ?? "" })}
      description={t("dialogs.disableUsed.callout.body")}
      confirmLabel={t("dialogs.disableUsed.confirm.label")}
      cancelLabel={tPages("cancel")}
      onConfirm={async () => {
        await perform(updateForm, {
          params: { id },
          body: { status: "DISABLED" } satisfies Body<"updateForm">,
        });
        toast({ title: t("dialogs.disableUsed.toast"), variant: "success" });
      }}
    >
      {offered(getForm) && <UsesOf id={id} />}
    </ConfirmDialog>
  );
}
