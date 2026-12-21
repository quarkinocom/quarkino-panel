"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { useToast } from "@/components/ui/toast";
import { deleteMenuItem } from "@/lib/api/generated/quarkino-operations";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { usePage } from "@/lib/pages/PageProvider";

import { below, type MenuItem } from "./menus";

/** The branch below an item goes with it, so it asks for the item's own address. */
export function DeleteMenuItemDialog({ record, onClose }: CustomDialogProps) {
  const item = record as MenuItem;
  const { params, perform, reading, t } = usePage();
  const tPages = useTranslations("pages");
  const toast = useToast();
  const inside = below(item);
  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      tone="danger"
      title={t("dialogs.deleteItem.title", { name: item.label })}
      description={
        <>
          {t("dialogs.deleteItem.body")}
          <span className="text-foreground mt-3 block">
            {reading.words("branch-size", { count: inside })}
          </span>
        </>
      }
      confirmLabel={t("dialogs.deleteItem.confirm.label")}
      cancelLabel={tPages("cancel")}
      onConfirm={async () => {
        await perform(deleteMenuItem, { params: { id: params.id ?? "", itemId: item.id } });
        toast({ title: t("dialogs.deleteItem.toast"), variant: "success" });
      }}
    />
  );
}
