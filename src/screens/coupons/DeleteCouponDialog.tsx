"use client";
import { useTranslations } from "next-intl";

import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { useToast } from "@/components/ui/toast";
import { deleteCoupon } from "@/lib/api/generated/quarkino-operations";
import type { Row } from "@/lib/api/shapes";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { usePage } from "@/lib/pages/PageProvider";

/** A deleted code does not come back, so it asks for the code itself. */
export function DeleteCouponDialog({ record, onClose }: CustomDialogProps) {
  const coupon = record as Row<"listCoupons", "coupons">;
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
      title={t("dialogs.delete.title", { name: coupon.code })}
      description={t("dialogs.delete.body")}
      confirmLabel={t("dialogs.delete.confirm.label")}
      cancelLabel={tPages("cancel")}
      typed={coupon.code}
      onConfirm={async () => {
        await perform(deleteCoupon, { params: { id: coupon.id } });
        toast({ title: t("dialogs.delete.toast"), variant: "success" });
        // On its own page there is nothing left to read.
        if (params.id === coupon.id) tools.go("list");
      }}
    />
  );
}
