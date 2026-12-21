"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { useToast } from "@/components/ui/toast";
import { retireProductUnit } from "@/lib/api/generated/quarkino-operations";
import type { Body } from "@/lib/api/shapes";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { PageIcon } from "@/lib/pages/icons";
import { usePage } from "@/lib/pages/PageProvider";

import { unitName, variantName, type Listed, type Unit } from "./stock";

/** A retired variant never comes back, so its code or its name is typed, and a reason given. */
export function RetireDialog({ record, onClose }: CustomDialogProps) {
  const unit = record as Unit | Listed;
  const { perform, reading, t } = usePage();
  const tPages = useTranslations("pages");
  const toast = useToast();
  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      tone="danger"
      icon={<PageIcon name="archive" className="size-6" />}
      title={t("dialogs.retire.title", { name: unitName(unit, reading) })}
      description={
        <>
          {t("dialogs.retire.callout.body")}
          <span className="text-foreground mt-3 block">
            {reading.words("retire-stock", { count: unit.quantity })}
          </span>
        </>
      }
      confirmLabel={t("dialogs.retire.confirm.label")}
      cancelLabel={tPages("cancel")}
      typed={unit.code || variantName(unit, reading)}
      reason={{
        label: t("dialogs.retire.fields.reason.label"),
        placeholder: t("dialogs.retire.fields.reason.help"),
        required: true,
      }}
      onConfirm={async (reason = "") => {
        const body: Body<"retireProductUnit"> = { reason: reason.trim() };
        await perform(retireProductUnit, { params: { id: unit.id }, body });
        toast({ title: t("dialogs.retire.toast"), variant: "success" });
      }}
    />
  );
}
