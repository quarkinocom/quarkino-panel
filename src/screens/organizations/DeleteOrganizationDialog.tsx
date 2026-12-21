"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { useToast } from "@/components/ui/toast";
import { deleteOrganization } from "@/lib/api/generated/quarkino-operations";
import type { Row } from "@/lib/api/shapes";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { usePage } from "@/lib/pages/PageProvider";

/** Everything it holds goes with it, so it asks for the organisation's own key. */
export function DeleteOrganizationDialog({ record, onClose }: CustomDialogProps) {
  const organization = record as Row<"listOrganizations", "organizations">;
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
      title={t("dialogs.delete.title", { name: organization.name })}
      description={
        <>
          {t("dialogs.delete.body")}
          <span className="text-foreground mt-3 block">
            {reading.words("erased", { count: organization.memberCount })}
          </span>
        </>
      }
      confirmLabel={t("dialogs.delete.confirm.label")}
      cancelLabel={tPages("cancel")}
      typed={organization.key}
      onConfirm={async () => {
        await perform(deleteOrganization, { params: { id: organization.id } });
        toast({ title: t("dialogs.delete.toast"), variant: "success" });
        tools.go("list");
      }}
    />
  );
}
