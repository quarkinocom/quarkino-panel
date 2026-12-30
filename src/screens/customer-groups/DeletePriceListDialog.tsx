"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { useToast } from "@/components/ui/toast";
import { isAppError } from "@/lib/api/app-error";
import { deletePriceList } from "@/lib/api/generated/quarkino-operations";
import type { Row } from "@/lib/api/shapes";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { usePage } from "@/lib/pages/PageProvider";

const HAS_PRICES = "price_list.has_prices";

/**
 * An empty list is deleted when asked. One that holds prices is refused with how
 * many, and is then deleted with them only once its own key is typed.
 */
export function DeletePriceListDialog({ record, onClose }: CustomDialogProps) {
  const list = record as Row<"listPriceLists", "priceLists">;
  const { params, perform, reading, t, tools } = usePage();
  const tPages = useTranslations("pages");
  const toast = useToast();
  const [prices, setPrices] = React.useState<string | null>(null);
  const shared = {
    open: true,
    onOpenChange: (open: boolean) => {
      if (!open) onClose();
    },
    tone: "danger" as const,
    title: t("dialogs.deletePriceList.title", { name: list.name }),
    confirmLabel: t("dialogs.deletePriceList.confirm.label"),
    cancelLabel: tPages("cancel"),
  };
  const remove = async (force: boolean) => {
    await perform(deletePriceList, {
      params: { id: list.id },
      ...(force && { query: { force: "true" } }),
    });
    toast({ title: t("dialogs.deletePriceList.toast"), variant: "success" });
    // On its own page there is nothing left to read.
    if (params.id === list.id) tools.go("priceLists");
  };
  const instead = (
    <span className="text-foreground mt-3 block">{t("dialogs.deletePriceList.callout.body")}</span>
  );

  if (prices !== null) {
    return (
      <ConfirmDialog
        key="with-prices"
        {...shared}
        description={
          <>
            {prices} {reading.words("list-has-prices")}
            {instead}
          </>
        }
        typed={list.key}
        onConfirm={() => remove(true)}
      />
    );
  }
  return (
    <ConfirmDialog
      key="asked"
      {...shared}
      confirmLabel={t("dialogs.deleteGroup.confirm.label")}
      description={
        <>
          {t("dialogs.deletePriceList.body")}
          {instead}
        </>
      }
      onConfirm={async () => {
        try {
          await remove(false);
        } catch (error) {
          if (!isAppError(error) || error.key !== HAS_PRICES) throw error;
          setPrices(error.message);
          return new Promise<never>(() => {});
        }
      }}
    />
  );
}
