"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { SkeletonText } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { getOrderWorkflow, updateOrderStatus } from "@/lib/api/generated/quarkino-operations";
import { useSession } from "@/lib/api/react/SessionProvider";
import type { Answer, Body } from "@/lib/api/shapes";
import type { FormValues } from "@/lib/forms/types";
import type { CustomDialogProps, RecordSource } from "@/lib/pages/binding";
import { ReadFailure } from "@/lib/pages/blocks";
import { instantOf } from "@/lib/pages/instant";
import { Note } from "@/lib/pages/PageDialogs";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import { statusFields } from "./dialog-fields";
import { DialogForm, takenOver } from "./DialogForm";
import { amount, stateChip, text, type ListedOrder } from "./orders";
import { useSentOnce } from "./sent-once";

const WORKFLOW: RecordSource<Answer<"getOrderWorkflow">> = { operation: getOrderWorkflow };

/** What ends an order may take its money back, by the category its owner gave it. */
const ENDS = ["CANCELLED", "REFUNDED"];

const requestOf = (values: FormValues): Body<"updateOrderStatus"> => {
  const tracking = text(values.trackingCode);
  const eta = text(values.estimatedDeliveryAt);
  const note = text(values.note);
  return {
    status: text(values.status),
    ...(tracking && { trackingCode: tracking }),
    ...(eta && { estimatedDeliveryAt: instantOf(eta, "00:00") }),
    ...(note && { note }),
  };
};

/** The moves the owner's workflow has from where the order is, and nothing else. */
export function StatusDialog({ record, onClose }: CustomDialogProps) {
  const order = record as ListedOrder;
  const { perform, reading, t } = usePage();
  const { can } = useSession();
  const { words } = reading;
  const tPages = useTranslations("pages");
  const toast = useToast();
  const [asked, setAsked] = React.useState<FormValues>();
  const [confirming, setConfirming] = React.useState(false);
  const { locked, send } = useSentOnce(`order/${order.id}`);
  const { record: workflow, error, refetch } = useRecord(WORKFLOW);

  const moves = (workflow?.transitions ?? [])
    .filter(
      ({ fromKey, toKey, allowAdmin, requiredCapability }) =>
        fromKey === order.status &&
        toKey &&
        allowAdmin !== false &&
        (!requiredCapability || can(requiredCapability)),
    )
    .toSorted((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
  const stateOf = (key: string) => workflow?.states.find((state) => state.key === key);
  const nameOf = (key: string) => {
    const { label } = stateChip(key, reading);
    return label === key ? (stateOf(key)?.name ?? key) : label;
  };

  const save = (values: FormValues) =>
    perform(updateOrderStatus, { params: { id: order.id }, body: requestOf(values) });

  if (confirming && asked) {
    const title = words("move-money-title", {
      number: order.orderNumber,
      state: nameOf(text(asked.status)),
    });
    return (
      <ConfirmDialog
        open
        tone="danger"
        onOpenChange={(open) => {
          if (!open) setConfirming(false);
        }}
        title={title}
        description={words("move-money-body", {
          amount: amount(order.totalCents, order.currency, reading) ?? "",
        })}
        typed={order.orderNumber}
        disabled={locked}
        confirmLabel={t("dialogs.status.confirm.label")}
        cancelLabel={tPages("cancel")}
        onConfirm={async () => {
          await send(() => save(asked));
          toast({ title: t("dialogs.status.toast"), variant: "success" });
          onClose();
        }}
      >
        {locked && <Note tone="danger">{words("unanswered")}</Note>}
      </ConfirmDialog>
    );
  }

  return (
    <DialogForm
      id="status"
      values={{ name: order.orderNumber, state: nameOf(order.status) }}
      bindings={statusFields(
        moves.map(({ toKey, label }) => ({ value: toKey!, label: label || nameOf(toKey!) })),
      )}
      initial={asked ?? { status: moves[0]?.toKey }}
      onClose={onClose}
      onSubmit={async (values) => {
        if (ENDS.includes(stateOf(text(values.status))?.category ?? "")) {
          setAsked(values);
          setConfirming(true);
          return takenOver();
        }
        await save(values);
        onClose();
      }}
      instead={
        workflow === undefined ? (
          error ? (
            <ReadFailure error={error} onRetry={() => void refetch()} />
          ) : (
            <SkeletonText lines={4} />
          )
        ) : moves.length === 0 ? (
          <Note tone="info">{words("no-moves")}</Note>
        ) : undefined
      }
    />
  );
}
