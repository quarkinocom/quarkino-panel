"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { SkeletonText } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { isAppError, isUnanswered } from "@/lib/api/app-error";
import {
  getOrder,
  getOrderWorkflow,
  updateOrderStatus,
} from "@/lib/api/generated/quarkino-operations";
import { useSession } from "@/lib/api/react/SessionProvider";
import type { Answer, Body } from "@/lib/api/shapes";
import type { FormValues } from "@/lib/forms/types";
import type { CustomDialogProps, RecordSource } from "@/lib/pages/binding";
import { ReadFailure } from "@/lib/pages/blocks";
import { instantOf } from "@/lib/pages/instant";
import { Note } from "@/lib/pages/PageDialogs";
import { usePage, useRecord } from "@/lib/pages/PageProvider";
import { shippedName } from "@/lib/pages/shipped";

import { SHIPPED_MOVES } from "../order-workflow/workflow";
import { CancelOrder } from "./CancelDialog";
import { statusFields } from "./dialog-fields";
import { DialogForm, takenOver } from "./DialogForm";
import { gatewaySilent } from "./money-back";
import { amount, stateChip, text, type ListedOrder, type Order } from "./orders";

const WORKFLOW: RecordSource<Answer<"getOrderWorkflow">> = { operation: getOrderWorkflow };

/** What ends an order may take its money back, by the category its owner gave it. */
const ENDS = ["CANCELLED", "REFUNDED"];
const isCancelled = (category: string | null | undefined) => category === "CANCELLED";

/** The guard that has an operator say why: a cancel of somebody else's order. */
const SAYS_WHY = "guard.customer_confirmed";

type Transition = Answer<"getOrderWorkflow">["transitions"][number];

/** One move the operator may make, with the workflow's edge behind it where it is known. */
interface Move {
  to: string;
  label: string;
  edge?: Transition;
}

/**
 * The request, made from the state the operator read: a move of an order that
 * somebody else has moved since is refused rather than judged anew.
 */
export const requestOf = (
  values: FormValues,
  read: string,
  reason?: string,
): Body<"updateOrderStatus"> => {
  const tracking = text(values.trackingCode);
  const eta = text(values.estimatedDeliveryAt);
  const note = text(values.note);
  const why = reason?.trim();
  return {
    status: text(values.status),
    expectedState: read,
    ...(tracking && { trackingCode: tracking }),
    ...(eta && { estimatedDeliveryAt: instantOf(eta, "00:00") }),
    ...(note && { note }),
    ...(why && { reason: why }),
  };
};

/**
 * The moves the server says this operator may make from where the order is.
 * Where the order cannot be read, the owner's workflow says, as it always did.
 */
export function StatusDialog({ record, onClose }: CustomDialogProps) {
  const order = record as ListedOrder;
  const { perform, reading, t, tools } = usePage();
  const { can } = useSession();
  const { words } = reading;
  const tPages = useTranslations("pages");
  const toast = useToast();
  const [asked, setAsked] = React.useState<FormValues>();
  const [confirming, setConfirming] = React.useState(false);
  const [silent, setSilent] = React.useState(false);
  const { record: workflow, error, refetch } = useRecord(WORKFLOW);
  const now = useRecord<Answer<"getOrder">>({
    operation: getOrder,
    params: () => ({ id: order.id }),
  });

  // A move the server shipped and nobody renamed is said in the panel's words.
  const moveLabel = (key: string | undefined, label: string | null | undefined) =>
    shippedName(reading.words, "move", SHIPPED_MOVES, key, label);
  const edgeOf = (key: string) => workflow?.transitions.find((one) => one.key === key);
  const fromWorkflow = (workflow?.transitions ?? [])
    .filter(
      ({ fromKey, toKey, allowAdmin, requiredCapability }) =>
        fromKey === order.status &&
        toKey &&
        allowAdmin !== false &&
        (!requiredCapability || can(requiredCapability)),
    )
    .toSorted((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
    .map((edge): Move => ({ to: edge.toKey!, label: moveLabel(edge.key, edge.label), edge }));
  // The server's own answer, when it is about the state the operator was shown.
  const served =
    now.record && now.record.order.status === order.status ? now.record.availableMoves : null;
  const moves: Move[] = served
    ? served.map(({ key, status, label }) => ({
        to: status,
        label: moveLabel(key, label),
        edge: edgeOf(key),
      }))
    : fromWorkflow;
  const stateOf = (key: string) => workflow?.states.find((state) => state.key === key);
  const nameOf = (key: string) => {
    const { label } = stateChip(key, reading);
    return label === key ? (stateOf(key)?.name ?? key) : label;
  };
  const moveTo = (status: string) => moves.find(({ to }) => to === status);
  const needsReason = (status: string) =>
    moveTo(status)?.edge?.guardKeys?.includes(SAYS_WHY) ?? false;

  const save = async (values: FormValues, reason?: string) => {
    try {
      return await perform(updateOrderStatus, {
        params: { id: order.id },
        body: requestOf(values, order.status, reason),
      });
    } catch (failure) {
      // Somebody moved it, or money came in the moment before: the sentence says
      // which, and the order is read again for the operator to choose anew.
      if (isAppError(failure) && failure.changedSinceRead) tools.refresh();
      throw failure;
    }
  };

  if (confirming && asked) {
    const status = text(asked.status);
    const ends = ENDS.includes(stateOf(status)?.category ?? "");
    if (isCancelled(stateOf(status)?.category)) {
      const { status: to, ...more } = requestOf(asked, order.status);
      return (
        <CancelOrder
          order={now.record?.order ?? (order as Order)}
          to={to}
          more={more}
          onClose={onClose}
        />
      );
    }
    const title = words("move-money-title", {
      number: order.orderNumber,
      state: nameOf(status),
    });
    return (
      <ConfirmDialog
        open
        tone="danger"
        onOpenChange={(open) => {
          if (!open) setConfirming(false);
        }}
        title={title}
        description={
          ends
            ? words("move-money-body", {
                amount: amount(order.totalCents, order.currency, reading) ?? "",
              })
            : undefined
        }
        reason={needsReason(status) ? { label: words("cancel-reason"), required: true } : undefined}
        typed={ends ? order.orderNumber : undefined}
        confirmLabel={t("dialogs.status.confirm.label")}
        cancelLabel={tPages("cancel")}
        onConfirm={async (reason) => {
          try {
            await save(asked, reason);
          } catch (error) {
            setSilent(isUnanswered(error));
            tools.refresh();
            if (gatewaySilent(error)) {
              toast({ title: error.message, variant: "warning" });
              onClose();
              return;
            }
            throw error;
          }
          toast({ title: t("dialogs.status.toast"), variant: "success" });
          onClose();
        }}
      >
        {silent && <Note tone="warning">{words("move-unanswered")}</Note>}
      </ConfirmDialog>
    );
  }

  const reads = workflow === undefined || (now.record === undefined && !now.error);
  return (
    <DialogForm
      id="status"
      values={{ name: order.orderNumber, state: nameOf(order.status) }}
      bindings={statusFields(
        moves.map(({ to, label }) => ({ value: to, label: label || nameOf(to) })),
      )}
      initial={asked ?? { status: moves[0]?.to }}
      onClose={onClose}
      onSubmit={async (values) => {
        const status = text(values.status);
        if (ENDS.includes(stateOf(status)?.category ?? "") || needsReason(status)) {
          setAsked(values);
          setConfirming(true);
          return takenOver();
        }
        await save(values);
        onClose();
      }}
      instead={
        reads ? (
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
