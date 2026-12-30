"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { SkeletonText } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { isUnanswered } from "@/lib/api/app-error";
import { getOrderEditPolicy, recordOrderPayment } from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body } from "@/lib/api/shapes";
import type { FormValues } from "@/lib/forms/types";
import type { CustomDialogProps, RecordSource } from "@/lib/pages/binding";
import { ReadFailure } from "@/lib/pages/blocks";
import { instantOf } from "@/lib/pages/instant";
import { Note } from "@/lib/pages/PageDialogs";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import { METHODS, paymentFields } from "./dialog-fields";
import { DialogForm, takenOver } from "./DialogForm";
import { fromMajor, moneyUnit, text, toMajor, type ListedOrder } from "./orders";

type Sent = Body<"recordOrderPayment">;

/**
 * Money that came in by hand. It is asked about twice, with the amount and the
 * order's number, and it has one key from when the dialog opens: sent again
 * after no answer, it is the same payment.
 */
export function PaymentDialog({ record, onClose }: CustomDialogProps) {
  const order = record as ListedOrder;
  const { currency = "" } = order;
  const { perform, reading, t } = usePage();
  const { words } = reading;
  const tPages = useTranslations("pages");
  const toast = useToast();
  const [key] = React.useState(() => crypto.randomUUID());
  const [typed, setTyped] = React.useState<FormValues>();
  const [asked, setAsked] = React.useState<Sent>();
  const [silent, setSilent] = React.useState(false);

  const source = React.useMemo<RecordSource<Answer<"getOrderEditPolicy">>>(
    () => ({ operation: getOrderEditPolicy, params: () => ({ id: order.id }) }),
    [order.id],
  );
  const { record: policy, error, refetch } = useRecord(source);
  const owed = policy?.settlement.owedCents;

  if (asked) {
    const id = Object.entries(METHODS).find(([, sent]) => sent === asked.method)?.[0];
    return (
      <ConfirmDialog
        open
        onOpenChange={(open) => {
          if (open) return;
          // Nobody knows what became of it: another amount would be another payment.
          if (silent) onClose();
          else setAsked(undefined);
        }}
        title={words("payment-title", {
          amount: reading.money(asked.amountCents, currency),
          number: order.orderNumber,
        })}
        description={words("payment-body", {
          method: id ? t(`dialogs.recordPayment.fields.method.options.${id}.label`) : asked.method,
        })}
        confirmLabel={words("payment-confirm")}
        cancelLabel={tPages("cancel")}
        onConfirm={async () => {
          try {
            await perform(recordOrderPayment, { params: { id: order.id }, body: asked });
          } catch (error) {
            setSilent(isUnanswered(error));
            throw error;
          }
          toast({ title: t("dialogs.recordPayment.toast"), variant: "success" });
          onClose();
        }}
      >
        {silent && <Note tone="warning">{words("payment-unanswered")}</Note>}
      </ConfirmDialog>
    );
  }
  return (
    <DialogForm
      id="recordPayment"
      values={{
        name: order.orderNumber,
        owed: owed === undefined ? "…" : reading.money(owed, currency),
      }}
      bindings={paymentFields(moneyUnit(currency, reading))}
      initial={
        typed ?? { amountCents: owed ? toMajor(owed, currency) : null, method: METHODS.cash }
      }
      onClose={onClose}
      onSubmit={(values) => {
        const bankRef = text(values.bankRef);
        const day = text(values.effectiveAt);
        setTyped(values);
        setAsked({
          amountCents: fromMajor(Number(values.amountCents), currency),
          method: text(values.method),
          idempotencyKey: key,
          ...(bankRef && { bankRef }),
          ...(day && { effectiveAt: instantOf(day, "00:00") }),
        });
        return takenOver();
      }}
      instead={
        policy ? undefined : error ? (
          <ReadFailure error={error} onRetry={() => void refetch()} />
        ) : (
          <SkeletonText lines={4} />
        )
      }
    />
  );
}
