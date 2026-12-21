"use client";
import { useTranslations } from "next-intl";

import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { useToast } from "@/components/ui/toast";
import { deletePriceList } from "@/lib/api/generated/quarkino-operations";
import type { Row } from "@/lib/api/shapes";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { usePage } from "@/lib/pages/PageProvider";

/** Its prices go with it, so it asks for the list's own key and sends `force`. */
export function DeletePriceListDialog({ record, onClose }: CustomDialogProps) {
  const list = record as Row<"listPriceLists", "priceLists">;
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
      title={t("dialogs.deletePriceList.title", { name: list.name })}
      description={
        <>
          {t("dialogs.deletePriceList.body")}
          <span className="text-foreground mt-3 block">
            {t("dialogs.deletePriceList.callout.body")}
          </span>
        </>
      }
      confirmLabel={t("dialogs.deletePriceList.confirm.label")}
      cancelLabel={tPages("cancel")}
      typed={list.key}
      onConfirm={async () => {
        // Without `force` a list that holds prices is refused; this one is asked for by name.
        await perform(deletePriceList, { params: { id: list.id }, query: { force: "true" } });
        toast({ title: t("dialogs.deletePriceList.toast"), variant: "success" });
        // On its own page there is nothing left to read.
        if (params.id === list.id) tools.go("priceLists");
      }}
    />
  );
}
