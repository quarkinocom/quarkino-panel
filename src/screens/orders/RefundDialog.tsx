"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Modal, ModalBody, ModalHeader } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { isUnanswered } from "@/lib/api/app-error";
import {
  recordOrderPaymentReturn,
  refundOrder,
  refundOrderExcess,
} from "@/lib/api/generated/quarkino-operations";
import type { Operation } from "@/lib/api/operations";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { Note } from "@/lib/pages/PageDialogs";
import { usePage } from "@/lib/pages/PageProvider";

import { takenOver } from "./DialogForm";
import { byHandFirst, excessOf, gatewaySilent, halfRefunded } from "./money-back";
import { amount, customerName, type Order } from "./orders";

/**
 * Asks the gateway for money once. A press that got no answer may be made again:
 * it goes under the same key, and the server answers with what became of the
 * first. The order is read again after every refusal, since part of the money may
 * have moved or more may just have come in.
 */
function useMoneyBack(order: Order, operation: Operation, onClose: () => void) {
  const { perform, tools } = usePage();
  const toast = useToast();
  const [silent, setSilent] = React.useState(false);
  const send = async (done: string, onRefused?: (error: unknown) => boolean) => {
    try {
      await perform(operation, { params: { id: order.id } });
    } catch (error) {
      setSilent(isUnanswered(error));
      tools.refresh();
      if (gatewaySilent(error)) {
        toast({ title: error.message, variant: "warning" });
        onClose();
        return;
      }
      // Another question has taken this one's place, and must not be closed with it.
      if (onRefused?.(error)) return takenOver();
      throw error;
    }
    toast({ title: done, variant: "success" });
  };
  return { silent, send };
}

/** What only a person can give back goes first, and is written down. */
function HandFirst({
  order,
  message,
  onClose,
}: {
  order: Order;
  message: string;
  onClose: () => void;
}) {
  const { offered, reading, t, tools } = usePage();
  const tPages = useTranslations("pages");
  return (
    <Modal isOpen onClose={onClose} layout="sections">
      <ModalHeader title={t("dialogs.refund.title", { name: order.orderNumber })} />
      <ModalBody className="flex flex-col gap-5">
        <Note tone="warning">{message}</Note>
        <div className="flex flex-wrap gap-2">
          {offered(recordOrderPaymentReturn) && (
            <Button
              type="button"
              onClick={() => tools.open("recordReturn", order, order.orderNumber)}
            >
              {reading.words("return-action")}
            </Button>
          )}
          <Button type="button" variant="outline" onClick={onClose}>
            {tPages("cancel")}
          </Button>
        </div>
      </ModalBody>
    </Modal>
  );
}

/** All that is left of what was paid, sent back. */
export function RefundDialog({ record, onClose }: CustomDialogProps) {
  const order = record as Order;
  const { reading, t } = usePage();
  const tPages = useTranslations("pages");
  const { silent, send } = useMoneyBack(order, refundOrder, onClose);
  const held = order.moneyByHand?.heldCents ?? 0;
  const [first, setFirst] = React.useState<string | null>(
    held > 0
      ? reading.words("by-hand-first", { amount: amount(held, order.currency, reading) ?? "" })
      : null,
  );
  // The rest of a refund that went half way is no amount the server names.
  const half = halfRefunded(order);
  const values = {
    name: order.orderNumber,
    customer: customerName(order),
    amount: amount(order.paidCents ?? order.totalCents, order.currency, reading) ?? "",
  };
  if (first !== null) return <HandFirst order={order} message={first} onClose={onClose} />;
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
          {half ? reading.words("money.half-body") : t("dialogs.refund.body", values)}{" "}
          <span className="text-foreground mt-3 block">{t("dialogs.refund.callout.body")}</span>
        </>
      }
      typed={order.orderNumber}
      confirmLabel={half ? reading.words("money.rest") : t("dialogs.refund.confirm.label")}
      cancelLabel={tPages("cancel")}
      onConfirm={() =>
        send(t("dialogs.refund.toast"), (error) => {
          if (!byHandFirst(error)) return false;
          setFirst(error.message);
          return true;
        })
      }
    >
      {silent && <Note tone="warning">{reading.words("unanswered")}</Note>}
    </ConfirmDialog>
  );
}

/** Only what was paid above the total, back through the gateway. The order stays paid. */
export function ExcessDialog({ record, onClose }: CustomDialogProps) {
  const order = record as Order;
  const { reading, t } = usePage();
  const tPages = useTranslations("pages");
  const { silent, send } = useMoneyBack(order, refundOrderExcess, onClose);
  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={t("dialogs.excessRefund.title", {
        amount: amount(excessOf(order).gateway, order.currency, reading) ?? "",
      })}
      description={t("dialogs.excessRefund.body")}
      confirmLabel={t("dialogs.excessRefund.confirm.label")}
      cancelLabel={tPages("cancel")}
      onConfirm={() => send(t("dialogs.excessRefund.toast"))}
    >
      {silent && <Note tone="warning">{reading.words("unanswered")}</Note>}
    </ConfirmDialog>
  );
}
