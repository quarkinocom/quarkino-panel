"use client";
import * as React from "react";

import { SkeletonText } from "@/components/ui/skeleton";
import { isAppError, type AppError } from "@/lib/api/app-error";
import { convertReservation, listOrders } from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body } from "@/lib/api/shapes";
import type { CustomDialogProps, FieldBindings, RecordSource } from "@/lib/pages/binding";
import { ReadFailure } from "@/lib/pages/blocks";
import { Note } from "@/lib/pages/PageDialogs";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import { DialogForm } from "../orders/DialogForm";
import { customerName, type ListedOrder } from "../orders/orders";
import { pieceOf, type Hold } from "./hold";

/** The drafts still open, newest first: as many as one page of the list answers. */
const DRAFTS: RecordSource<ListedOrder[]> = {
  operation: listOrders,
  query: () => ({ status: "draft", sort: "-createdAt", pageSize: "100" }),
  pick: ({ orders }: Answer<"listOrders">) => orders,
};

/** The draft's version is the one it was read in, and the server refuses it once it has moved on. */
const STALE = "order_desk.version_stale";
const MISSING = "order_desk.version_required";

/** The request's own name for the draft, where a refusal about it lands. */
const DRAFT: keyof Body<"convertReservation"> = "orderId";

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");

/**
 * A held piece moved onto an open draft order, without ever being free in
 * between. The request carries the draft's version as this dialog read it; a
 * draft somebody changed since is refused, read again, and chosen again.
 */
export function ConvertDialog({ record, onClose }: CustomDialogProps) {
  const hold = record as Hold;
  const { offered, perform, reading } = usePage();
  const { words } = reading;
  const mayList = offered(listOrders);
  const { record: listed, error, refetch } = useRecord(mayList ? DRAFTS : undefined);
  // Only a draft whose version was read can be named: the request has to carry it.
  const drafts = (listed ?? []).filter(({ version }) => typeof version === "number");

  const bindings: FieldBindings = {
    draft: {
      name: DRAFT,
      options: () =>
        drafts.map((draft) => ({
          value: draft.id,
          label: words("draft-option", {
            number: draft.orderNumber,
            customer: customerName(draft),
          }),
        })),
    },
  };

  /** A refusal about the version, said in the panel's words; the drafts are read again. */
  const explained = (failure: AppError): AppError => {
    if (failure.key !== STALE && failure.key !== MISSING) return failure;
    void refetch();
    return {
      ...failure,
      fields: undefined,
      message: words(failure.key === STALE ? "convert-stale" : "convert-version-required"),
    };
  };

  const instead = !mayList ? (
    <Note tone="info">{words("drafts-hidden")}</Note>
  ) : error ? (
    <ReadFailure error={error} onRetry={() => void refetch()} />
  ) : listed === undefined ? (
    <SkeletonText lines={3} />
  ) : drafts.length === 0 ? (
    <Note tone="info">{words("no-drafts")}</Note>
  ) : undefined;

  return (
    <DialogForm
      id="convert"
      values={{ name: pieceOf(hold) }}
      bindings={bindings}
      initial={{ [DRAFT]: drafts[0]?.id }}
      onClose={onClose}
      instead={instead}
      onSubmit={async (values) => {
        const orderId = text(values[DRAFT]);
        const draft = drafts.find(({ id }) => id === orderId);
        const body: Body<"convertReservation"> = { orderId };
        try {
          await perform(convertReservation, {
            params: { id: hold.id },
            body,
            ifMatch: draft?.version === undefined ? undefined : String(draft.version),
          });
        } catch (failure) {
          throw isAppError(failure) ? explained(failure) : failure;
        }
        onClose();
      }}
    />
  );
}
