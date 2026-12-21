"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { useToast } from "@/components/ui/toast";
import { completeStocktake } from "@/lib/api/generated/quarkino-operations";
import type { Answer } from "@/lib/api/shapes";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { PageIcon } from "@/lib/pages/icons";
import { usePage } from "@/lib/pages/PageProvider";

import { stocktakeName, type Stocktake } from "./stock";

/** It moves stock and cannot be taken back, so how many lines were counted is typed. */
export function CompleteDialog({ record, onClose }: CustomDialogProps) {
  const stocktake = record as Stocktake;
  const { perform, reading, t } = usePage();
  const tPages = useTranslations("pages");
  const toast = useToast();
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
          {t("dialogs.complete.callout.body")}
          <span className="text-foreground mt-3 block">
            {reading.words("counted-now", {
              counted: stocktake.linesCounted,
              lines: stocktake.lines,
            })}
          </span>
        </>
      }
      confirmLabel={t("dialogs.complete.confirm.label")}
      cancelLabel={tPages("cancel")}
      typed={String(stocktake.linesCounted)}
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
