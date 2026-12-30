"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { useToast } from "@/components/ui/toast";
import { isUnanswered } from "@/lib/api/app-error";
import { refundOrder } from "@/lib/api/generated/quarkino-operations";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { Note } from "@/lib/pages/PageDialogs";
import { usePage } from "@/lib/pages/PageProvider";

import { gatewaySilent } from "./money-back";
import { amount, customerName, type Order } from "./orders";

/**
 * All that was paid, sent back once. A press that got no answer may be made
 * again: it goes under the same key, and the server answers with what became of
 * the first.
 */
export function RefundDialog({ record, onClose }: CustomDialogProps) {
  const order = record as Order;
  const { perform, reading, t, tools } = usePage();
  const tPages = useTranslations("pages");
  const toast = useToast();
  const [silent, setSilent] = React.useState(false);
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
      confirmLabel={t("dialogs.refund.confirm.label")}
      cancelLabel={tPages("cancel")}
      onConfirm={async () => {
        try {
          await perform(refundOrder, { params: { id: order.id } });
        } catch (error) {
          setSilent(isUnanswered(error));
          // The order is read again, so the page says what became of it: a
          // refused refund may have moved a part, and money may just have come in.
          tools.refresh();
          if (gatewaySilent(error)) {
            toast({ title: error.message, variant: "warning" });
            onClose();
            return;
          }
          throw error;
        }
        toast({ title: t("dialogs.refund.toast"), variant: "success" });
      }}
    >
      {silent && <Note tone="warning">{reading.words("unanswered")}</Note>}
    </ConfirmDialog>
  );
}
