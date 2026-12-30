"use client";
import * as React from "react";

import { useToast } from "@/components/ui/toast";
import { isUnanswered } from "@/lib/api/app-error";
import { updateOrderStatus } from "@/lib/api/generated/quarkino-operations";
import type { Body } from "@/lib/api/shapes";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { Note } from "@/lib/pages/PageDialogs";
import { usePage } from "@/lib/pages/PageProvider";

import { cancelFields, SHOP_DECISION } from "./dialog-fields";
import { DialogForm, takenOver } from "./DialogForm";
import { gatewaySilent } from "./money-back";
import { amount, text, type Order } from "./orders";

type Sent = Body<"updateOrderStatus">;

/**
 * An order cancelled, with the reason its customer reads and the note only the
 * team does. `to` is the cancelled state it goes to, and `more` what a move was
 * already given.
 */
export function CancelOrder({
  order,
  to,
  more,
  onClose,
}: {
  order: Order;
  to: string;
  more?: Omit<Sent, "status">;
  onClose: () => void;
}) {
  const { perform, reading, tools } = usePage();
  const { words } = reading;
  const toast = useToast();
  const [silent, setSilent] = React.useState(false);
  const paid = order.paidCents ?? 0;
  const held = order.moneyByHand?.heldCents ?? 0;
  // The gateway's part is named only where it is the whole of what was paid.
  const goesBack =
    held > 0
      ? words("cancel-hand", { amount: amount(held, order.currency, reading) ?? "" })
      : paid > 0 && order.refundSupported
        ? (order.refundedCents ?? 0) > 0
          ? words("cancel-gateway-rest")
          : words("cancel-gateway", { amount: amount(paid, order.currency, reading) ?? "" })
        : null;
  return (
    <DialogForm
      id="cancel"
      values={{ name: order.orderNumber }}
      bindings={cancelFields}
      initial={{ cancellationReasonKey: SHOP_DECISION }}
      onClose={onClose}
      onSubmit={async (values) => {
        const body: Sent = {
          ...more,
          status: to,
          expectedState: order.status,
          reason: text(values.reason),
          cancellationReasonKey: values.cancellationReasonKey as Sent["cancellationReasonKey"],
        };
        try {
          await perform(updateOrderStatus, { params: { id: order.id }, body });
        } catch (error) {
          setSilent(isUnanswered(error));
          // Money may have come in, or gone back in part: the page says which.
          tools.refresh();
          if (gatewaySilent(error)) {
            toast({ title: error.message, variant: "warning" });
            onClose();
            return takenOver();
          }
          throw error;
        }
        onClose();
      }}
    >
      {goesBack && <Note tone="warning">{goesBack}</Note>}
      {silent && <Note tone="warning">{words("move-unanswered")}</Note>}
    </DialogForm>
  );
}

/** The state every instance has for a cancelled order. */
export const CANCELLED = "cancelled";

export const CancelDialog = ({ record, onClose }: CustomDialogProps) => (
  <CancelOrder order={record as Order} to={CANCELLED} onClose={onClose} />
);
