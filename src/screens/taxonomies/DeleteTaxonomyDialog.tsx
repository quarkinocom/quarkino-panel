"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { useToast } from "@/components/ui/toast";
import { deleteTaxonomy } from "@/lib/api/generated/quarkino-operations";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { usePage } from "@/lib/pages/PageProvider";

/** Every term goes with it and nothing brings it back, so it asks for the taxonomy's own key. */
export function DeleteTaxonomyDialog({ record, onClose }: CustomDialogProps) {
  const taxonomy = record as { id: string; key: string; name: string };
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
      title={t("dialogs.delete.title", { name: taxonomy.name })}
      description={
        <>
          {t("dialogs.delete.body")}
          <span className="text-foreground mt-3 block">{t("dialogs.delete.callout.body")}</span>
        </>
      }
      confirmLabel={t("dialogs.delete.confirm.label")}
      cancelLabel={tPages("cancel")}
      typed={taxonomy.key}
      onConfirm={async () => {
        await perform(deleteTaxonomy, { params: { id: taxonomy.id } });
        toast({ title: t("dialogs.delete.toast"), variant: "success" });
        // On its own page there is nothing left to read.
        if (params.id === taxonomy.id) tools.go("list");
      }}
    />
  );
}
