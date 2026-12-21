"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { useToast } from "@/components/ui/toast";
import { deleteMenu } from "@/lib/api/generated/quarkino-operations";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { usePage } from "@/lib/pages/PageProvider";

/** Its items go with it and nothing brings it back, so it asks for the menu's own slug. */
export function DeleteMenuDialog({ record, onClose }: CustomDialogProps) {
  const menu = record as { id: string; slug: string; name: string };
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
      title={t("dialogs.delete.title", { name: menu.name })}
      description={
        <>
          {t("dialogs.delete.body")}
          <span className="text-foreground mt-3 block">{t("dialogs.delete.callout.body")}</span>
        </>
      }
      confirmLabel={t("dialogs.delete.confirm.label")}
      cancelLabel={tPages("cancel")}
      typed={menu.slug}
      onConfirm={async () => {
        await perform(deleteMenu, { params: { id: menu.id } });
        toast({ title: t("dialogs.delete.toast"), variant: "success" });
        // On its own page there is nothing left to read.
        if (params.id === menu.id) tools.go("list");
      }}
    />
  );
}
