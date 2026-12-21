"use client";
import { useTranslations } from "next-intl";

import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { useToast } from "@/components/ui/toast";
import { deleteMembershipPlan } from "@/lib/api/generated/quarkino-operations";
import type { Row } from "@/lib/api/shapes";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { usePage } from "@/lib/pages/PageProvider";

/**
 * A plan nobody holds is deleted and one somebody holds is switched off, so the
 * dialog says both and asks for the plan's own key before it sends anything.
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
        await perform(deleteMembershipPlan, { params: { id: plan.id } });
        toast({ title: t("dialogs.deletePlan.toast"), variant: "success" });
        if (params.id === plan.id) tools.go("list");
      }}
    />
  );
}
