"use client";
import { useTranslations } from "next-intl";

import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { useToast } from "@/components/ui/toast";
import { isAppError } from "@/lib/api/app-error";
import { deleteMembershipPlan } from "@/lib/api/generated/quarkino-operations";
import type { Row } from "@/lib/api/shapes";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { usePage } from "@/lib/pages/PageProvider";

/** The server's word that somebody has held it, so its history stays. */
const HELD = "membership.plan_in_use";

/**
 * A plan nobody ever held is deleted, once its own key is typed. One that
 * somebody held is refused, and the way on is to take it off sale.
 */
export function DeletePlanDialog({ record, onClose }: CustomDialogProps) {
  const plan = record as Row<"listMembershipPlans", "plans">;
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
      title={t("dialogs.deletePlan.title", { name: plan.name })}
      description={t("dialogs.deletePlan.body")}
      confirmLabel={t("dialogs.deletePlan.confirm.label")}
      cancelLabel={tPages("cancel")}
      typed={plan.key}
      onConfirm={async () => {
        try {
          await perform(deleteMembershipPlan, { params: { id: plan.id } });
        } catch (error) {
          if (!isAppError(error) || error.key !== HELD) throw error;
          onClose();
          tools.open("inUse", plan, plan.name);
          return;
        }
        toast({ title: t("dialogs.deletePlan.toast"), variant: "success" });
        if (params.id === plan.id) tools.go("list");
      }}
    />
  );
}
