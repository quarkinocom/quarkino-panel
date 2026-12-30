"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { useToast } from "@/components/ui/toast";
import { isAppError } from "@/lib/api/app-error";
import { completeStocktake } from "@/lib/api/generated/quarkino-operations";
import type { Answer } from "@/lib/api/shapes";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { PageIcon } from "@/lib/pages/icons";
import { usePage } from "@/lib/pages/PageProvider";

import { stocktakeName, type Stocktake } from "./stock";
import { listedIn, useUnitNames } from "./unit-names";

interface Below {
  productUnitId: string;
  quantity: number;
}

/** The lines that kept the count open, so they can be counted again. */
function BelowZero({ lines }: { lines: readonly Below[] }) {
  const { words } = usePage().reading;
  const nameOf = useUnitNames(lines.map(({ productUnitId }) => productUnitId));
  if (lines.length === 0) return null;
  return (
    <div className="text-theme-sm text-foreground mt-3">
      <p>{words("below-zero")}</p>
      <ul className="list-inside list-disc">
        {lines.map(({ productUnitId, quantity }) => (
          <li key={productUnitId}>
            {words("below-line", { name: nameOf(productUnitId), count: quantity })}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** It moves stock and cannot be taken back, so how many lines were counted is typed. */
export function CompleteDialog({ record, onClose }: CustomDialogProps) {
  const stocktake = record as Stocktake;
  const { perform, reading, t } = usePage();
  const tPages = useTranslations("pages");
  const toast = useToast();
  const { words } = reading;
  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      icon={<PageIcon name="check" className="size-6" />}
      title={t("dialogs.complete.title")}
      description={
        <>
          <span className="text-foreground block font-medium">
            <bdi>{stocktakeName(stocktake, reading)}</bdi>
          </span>
          {t("dialogs.complete.callout.body")}{" "}
          {stocktake.location && words("close-at", { name: stocktake.location.name })}
          <span className="text-foreground mt-3 block">
            {words("counted-now", {
              counted: stocktake.linesCounted,
              lines: stocktake.lines,
            })}
          </span>
        </>
      }
      confirmLabel={t("dialogs.complete.confirm.label")}
      cancelLabel={tPages("cancel")}
      typed={String(stocktake.linesCounted)}
      afterRefusal={(error) =>
        isAppError(error) && error.key === "inventory.stock_below_zero" ? (
          <BelowZero lines={listedIn<Below>(error, "lines")} />
        ) : null
      }
      onConfirm={async () => {
        const answer = (await perform(completeStocktake, {
          params: { id: stocktake.id },
        })) as Answer<"completeStocktake">;
        toast({
          title: t("dialogs.complete.toast", { count: answer.stocktake.linesAdjusted }),
          variant: "success",
        });
      }}
    />
  );
}
