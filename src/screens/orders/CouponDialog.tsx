"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { FormField } from "@/components/ui/form-field";
import { NativeSelect } from "@/components/ui/native-select";
import { useToast } from "@/components/ui/toast";
import { releaseOrderCoupon } from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body } from "@/lib/api/shapes";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { PageIcon } from "@/lib/pages/icons";
import { usePage } from "@/lib/pages/PageProvider";

import { amount, codesOf, type Order } from "./orders";

/** The contract keeps a reason with it, which the design's dialog does not ask for. */
export function CouponDialog({ record, onClose }: CustomDialogProps) {
  const order = record as Order;
  const { id, orderNumber, currency } = order;
  const codes = codesOf(order);
  const { perform, reading, t } = usePage();
  const tPages = useTranslations("pages");
  const toast = useToast();
  const [code, setCode] = React.useState(codes[0] ?? "");
  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      icon={<PageIcon name="ticket" className="size-6" />}
      title={t("dialogs.releaseCoupon.title", { code, name: orderNumber })}
      description={t("dialogs.releaseCoupon.body")}
      reason={{ label: reading.words("coupon-reason"), required: true }}
      confirmLabel={t("dialogs.releaseCoupon.confirm.label")}
      cancelLabel={tPages("cancel")}
      onConfirm={async (reason = "") => {
        const body: Body<"releaseOrderCoupon"> = { reason: reason.trim() };
        const { restoredCents } = (await perform(releaseOrderCoupon, {
          params: { id, code },
          body,
        })) as Answer<"releaseOrderCoupon">;
        toast({
          title: t("dialogs.releaseCoupon.toast", {
            amount: amount(restoredCents, currency, reading) ?? "",
          }),
          variant: "success",
        });
      }}
    >
      {codes.length > 1 && (
        <FormField label={reading.words("coupon-which")}>
          <NativeSelect value={code} onChange={(event) => setCode(event.target.value)}>
            {codes.map((one) => (
              <option key={one} value={one}>
                {one}
              </option>
            ))}
          </NativeSelect>
        </FormField>
      )}
    </ConfirmDialog>
  );
}
