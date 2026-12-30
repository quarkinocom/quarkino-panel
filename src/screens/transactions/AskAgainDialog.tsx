"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { useToast } from "@/components/ui/toast";
import { isAppError } from "@/lib/api/app-error";
import { confirmPaymentTransaction } from "@/lib/api/generated/quarkino-operations";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { Note } from "@/lib/pages/PageDialogs";
import { usePage } from "@/lib/pages/PageProvider";

import { takenOver } from "../orders/DialogForm";
import type { Payment } from "./payment";

/** How the gateway can fail to confirm it, and the dialog that says each. */
const ANSWERS = {
  "payment.gateway_not_confirmed": "saidNo",
  "payment_gateway.gateway_unavailable": "stillSilent",
  "payment.not_confirmable": "cannotAsk",
} as const;
type Answered = (typeof ANSWERS)[keyof typeof ANSWERS];

/**
 * Asks the gateway once more about a payment it never answered for. It may say
 * no, stay silent, or have nothing to be asked with, and each leaves the
 * operator with something else to do: the server's sentence says which.
 */
export function AskAgainDialog({ record, onClose }: CustomDialogProps) {
  const payment = record as Payment;
  const { perform, reading, t, tools } = usePage();
  const tPages = useTranslations("pages");
  const toast = useToast();
  const [answer, setAnswer] = React.useState<{ id: Answered; message: string; at: number }>();

  const ask = async () => {
    try {
      await perform(confirmPaymentTransaction, { params: { id: payment.id } });
    } catch (error) {
      if (!isAppError(error)) throw error;
      const id = ANSWERS[error.key as keyof typeof ANSWERS] as Answered | undefined;
      if (!id) throw error;
      // Its mark may have come off, so the list is read again.
      tools.refresh();
      setAnswer((was) => ({ id, message: error.message, at: (was?.at ?? 0) + 1 }));
      return takenOver();
    }
    toast({ title: t("dialogs.askAgain.toast"), variant: "success" });
  };
  const dialog = answer?.id ?? "askAgain";
  return (
    <ConfirmDialog
      // Each answer is a question of its own, with its own button.
      key={answer?.at ?? 0}
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={t(`dialogs.${dialog}.title`)}
      description={
        answer?.message ??
        t("dialogs.askAgain.body", {
          amount: reading.money(payment.amountMinor, payment.currencyCode),
        })
      }
      confirmLabel={t(`dialogs.${dialog}.confirm.label`)}
      cancelLabel={tPages("cancel")}
      onConfirm={() => {
        if (dialog === "saidNo") return tools.refresh();
        if (dialog === "cannotAsk") {
          tools.open("unflag", payment, payment.trackingCode ?? payment.id);
          return takenOver();
        }
        return ask();
      }}
    >
      {(dialog === "stillSilent" || dialog === "cannotAsk") && (
        <Note tone="info">{t(`dialogs.${dialog}.callout.body`)}</Note>
      )}
    </ConfirmDialog>
  );
}
