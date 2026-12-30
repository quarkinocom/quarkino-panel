"use client";
import * as React from "react";

import { isUnanswered } from "@/lib/api/app-error";
import { recordOrderPaymentReturn } from "@/lib/api/generated/quarkino-operations";
import type { Body } from "@/lib/api/shapes";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { instantOf } from "@/lib/pages/instant";
import { Note } from "@/lib/pages/PageDialogs";
import { usePage } from "@/lib/pages/PageProvider";

import { METHODS, returnFields } from "./dialog-fields";
import { DialogForm } from "./DialogForm";
import { returnableByHand } from "./money-back";
import { fromMajor, moneyUnit, text, toMajor, type Order } from "./orders";

/**
 * Money a person gave back, written down. It has one key from when the dialog
 * opens: sent again after no answer, it is the same return.
 */
export function ReturnDialog({ record, onClose }: CustomDialogProps) {
  const order = record as Order;
  const { currency = "" } = order;
  const { perform, reading, tools } = usePage();
  const [key] = React.useState(() => crypto.randomUUID());
  const [silent, setSilent] = React.useState(false);
  const cents = returnableByHand(order) || (order.moneyByHand?.heldCents ?? 0);
  return (
    <DialogForm
      id="recordReturn"
      bindings={returnFields(moneyUnit(currency, reading))}
      initial={{
        amountCents: cents > 0 ? toMajor(cents, currency) : null,
        method: order.refundSupported === false ? METHODS["bank-transfer"] : METHODS.cash,
      }}
      onClose={onClose}
      onSubmit={async (values) => {
        const bankRef = text(values.bankRef);
        const day = text(values.effectiveAt);
        const body: Body<"recordOrderPaymentReturn"> = {
          amountCents: fromMajor(Number(values.amountCents), currency),
          method: text(values.method),
          reason: text(values.reason),
          idempotencyKey: key,
          ...(bankRef && { bankRef }),
          ...(day && { effectiveAt: instantOf(day, "00:00") }),
        };
        try {
          await perform(recordOrderPaymentReturn, { params: { id: order.id }, body });
        } catch (error) {
          setSilent(isUnanswered(error));
          // Somebody may have recorded it the moment before.
          tools.refresh();
          throw error;
        }
        onClose();
      }}
    >
      {silent && <Note tone="warning">{reading.words("return-unanswered")}</Note>}
    </DialogForm>
  );
}
