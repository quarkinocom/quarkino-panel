"use client";
import * as React from "react";

import { SkeletonText } from "@/components/ui/skeleton";
import { isUnanswered } from "@/lib/api/app-error";
import {
  addOrderLine,
  correctOrderAddress,
  createDeskCustomer,
  getOrderEditPolicy,
} from "@/lib/api/generated/quarkino-operations";
import { useSession } from "@/lib/api/react/SessionProvider";
import type { Answer, Body } from "@/lib/api/shapes";
import type { CustomDialogProps, RecordSource } from "@/lib/pages/binding";
import { ReadFailure } from "@/lib/pages/blocks";
import { Note } from "@/lib/pages/PageDialogs";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import { addressBindings, addressFields, heldAddress, sentAddress } from "./address";
import { PIECES, type FoundPiece } from "./desk";
import { customerFields, orderLineFields, PRICES } from "./dialog-fields";
import { DialogForm, unsent } from "./DialogForm";
import { because, FROZEN_ADDRESS } from "./EditOrder";
import { LookupField } from "./LookupField";
import { fromMajor, KINDS, moneyUnit, text, toMajor, type Order } from "./orders";

/**
 * The address, corrected. Whether it may still change is the server's answer for
 * this order, so a form it would refuse is not offered: the reason is said instead.
 */
export function AddressDialog({ record, onClose }: CustomDialogProps) {
  const { id, shipTo } = record as Order;
  const { perform, reading } = usePage();
  const source = React.useMemo<RecordSource<Answer<"getOrderEditPolicy">>>(
    () => ({ operation: getOrderEditPolicy, params: () => ({ id }) }),
    [id],
  );
  const asked = useRecord(source);
  const policy = asked.record?.policy;
  const instead = asked.error ? (
    <ReadFailure error={asked.error} onRetry={() => void asked.refetch()} />
  ) : !policy ? (
    <SkeletonText lines={4} />
  ) : policy.mayEditAddress ? null : (
    <Note tone="info">{because(policy.refusedBecause ?? FROZEN_ADDRESS, reading.words)}</Note>
  );
  return (
    <DialogForm
      id="address"
      fields={addressFields}
      bindings={addressBindings}
      initial={heldAddress(shipTo)}
      instead={instead}
      onClose={onClose}
      onSubmit={async (values) => {
        const body: Body<"correctOrderAddress"> = { address: sentAddress(values, shipTo) };
        await perform(correctOrderAddress, { params: { id }, body });
        onClose();
      }}
    />
  );
}

/**
 * A piece on an order that was placed, at the price it is given here. The same
 * line sent again after no answer goes under the same key, so it is added once.
 */
export function LineDialog({ record, onClose }: CustomDialogProps) {
  const { id, currency = "" } = record as Order;
  const { perform, reading, tools } = usePage();
  const { can } = useSession();
  const [silent, setSilent] = React.useState(false);
  const [piece, setPiece] = React.useState<FoundPiece | null>(null);
  // Its catalogue price is an answer only in the money the order was made in.
  const price =
    piece?.currency === currency && typeof piece.unitPriceCents === "number"
      ? toMajor(piece.unitPriceCents, currency)
      : null;
  return (
    <DialogForm
      id="addLine"
      formKey={piece?.id ?? ""}
      bindings={orderLineFields(moneyUnit(currency, reading), piece?.kind, can(PRICES))}
      about={piece ?? undefined}
      initial={{
        title: piece?.title.slice(0, 200) ?? "",
        unitPriceCents: price,
        quantity: 1,
        kind: piece?.kind ?? KINDS[0],
      }}
      onClose={onClose}
      onSubmit={async (values) => {
        if (!piece) throw unsent(reading.words("piece-missing"));
        const { productEntryId, productUnitId, reference } = piece;
        const quantity = Number(values.quantity);
        const body: Body<"addOrderLine"> = {
          productEntryId,
          ...(productUnitId && { productUnitId }),
          ...(reference && { reference }),
          title: text(values.title),
          kind: text(values.kind),
          unitPriceCents: fromMajor(Number(values.unitPriceCents), currency),
          ...(quantity > 0 && { quantity }),
        };
        try {
          await perform(addOrderLine, { params: { id }, body });
        } catch (error) {
          const unanswered = isUnanswered(error);
          setSilent(unanswered);
          // The order's lines are read again, so the page says what became of it.
          if (unanswered) tools.refresh();
          throw error;
        }
        onClose();
      }}
    >
      {silent && <Note tone="warning">{reading.words("line-unanswered")}</Note>}
      <LookupField
        lookup={PIECES}
        value={piece}
        onChoose={(next) => {
          // Another piece is another line, and another attempt.
          setSilent(false);
          setPiece(next);
        }}
      />
    </DialogForm>
  );
}

export type MadeCustomer = Answer<"createDeskCustomer">["customer"];

/** Opened by the page a new draft is written on, which is told who was made. */
export function CustomerDialog({ record, onClose }: CustomDialogProps) {
  const { onMade } = record as { onMade: (customer: MadeCustomer) => void };
  const { perform } = usePage();
  return (
    <DialogForm
      id="newCustomer"
      bindings={customerFields}
      onClose={onClose}
      onSubmit={async (values) => {
        const locale = text(values.locale);
        const body: Body<"createDeskCustomer"> = {
          email: text(values.email),
          firstName: text(values.firstName) || null,
          lastName: text(values.lastName) || null,
          phone: text(values.phone) || null,
          ...(locale && { locale }),
        };
        const { customer } = (await perform(createDeskCustomer, {
          body,
        })) as Answer<"createDeskCustomer">;
        onMade(customer);
        onClose();
      }}
    />
  );
}
