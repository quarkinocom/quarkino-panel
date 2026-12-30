"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { exportFormSubmissions } from "@/lib/api/generated/quarkino-operations";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { usePage } from "@/lib/pages/PageProvider";

import { TAKES_PEOPLE_OUT } from "../submissions/submissions";
import type { Listed } from "./forms";

/** Every lead of one form in a file, and what this role's file will not hold. */
export function ExportLeadsDialog({ record, onClose }: CustomDialogProps) {
  // From the list the record is the row; from a form's own page, the page's address.
  const form = record as Listed | undefined;
  const { offered, params, perform, t } = usePage();
  const tPages = useTranslations("pages");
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
          {!offered(TAKES_PEOPLE_OUT) && (
            <span className="text-foreground mt-3 block">{t("dialogs.export.callout.body")}</span>
          )}
        </>
      }
      confirmLabel={t("dialogs.export.confirm.label")}
      cancelLabel={tPages("cancel")}
      onConfirm={async () => {
        await perform(exportFormSubmissions, { params: { id: form?.id ?? params.id ?? "" } });
      }}
    />
  );
}
