"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { useToast } from "@/components/ui/toast";
import { deleteCampaign } from "@/lib/api/generated/quarkino-operations";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { usePage } from "@/lib/pages/PageProvider";

import type { Campaign } from "./campaigns";

/** It cannot be brought back, so it asks for the campaign's own key. */
export function DeleteCampaignDialog({ record, onClose }: CustomDialogProps) {
  const campaign = record as Campaign;
  const { perform, reading, t, tools } = usePage();
  const tPages = useTranslations("pages");
  const toast = useToast();
  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      tone="danger"
      title={t("dialogs.delete.title", { name: campaign.name })}
      description={
        <>
          {t("dialogs.delete.body")}
          <span className="text-foreground mt-3 block">{reading.words("typed-note")}</span>
        </>
      }
      confirmLabel={t("dialogs.delete.confirm.label")}
      cancelLabel={tPages("cancel")}
      typed={campaign.key}
      onConfirm={async () => {
        await perform(deleteCampaign, { params: { id: campaign.id } });
        toast({ title: t("dialogs.delete.toast"), variant: "success" });
        tools.go("list");
      }}
    />
  );
}
