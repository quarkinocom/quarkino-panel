"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { useToast } from "@/components/ui/toast";
import { refundOrder } from "@/lib/api/generated/quarkino-operations";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { Note } from "@/lib/pages/PageDialogs";
import { usePage } from "@/lib/pages/PageProvider";

import { amount, customerName, type Order } from "./orders";
import { useSentOnce } from "./sent-once";

/** All that was paid, sent back once: a second press is not a second try. */
export function RefundDialog({ record, onClose }: CustomDialogProps) {
  const order = record as Order;
  const { perform, reading, t } = usePage();
  const tPages = useTranslations("pages");
  const toast = useToast();
  const { locked, send } = useSentOnce(`order/${order.id}`);
  const values = {
    name: order.orderNumber,
    customer: customerName(order),
    amount: amount(order.paidCents ?? order.totalCents, order.currency, reading) ?? "",
  };
  return (
    <ConfirmDialog
      open
      tone="danger"
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={t("dialogs.refund.title", values)}
      description={
        <>
          {t("dialogs.refund.body", values)}{" "}
          <span className="text-foreground mt-3 block">{t("dialogs.refund.callout.body")}</span>
        </>
      }
      typed={order.orderNumber}
      disabled={locked}
      confirmLabel={t("dialogs.refund.confirm.label")}
      cancelLabel={tPages("cancel")}
      onConfirm={async () => {
        await send(() => perform(refundOrder, { params: { id: order.id } }));
        toast({ title: t("dialogs.refund.toast"), variant: "success" });
      }}
    >
      {locked && <Note tone="danger">{reading.words("unanswered")}</Note>}
    </ConfirmDialog>
  );
}
