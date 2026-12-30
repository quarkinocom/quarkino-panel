"use client";
import * as React from "react";

import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useToast } from "@/components/ui/toast";
import {
  addOrderDraftFreeLine,
  addOrderDraftLine,
  attachOrderDraftCoupon,
  finaliseOrderDraft,
  overrideOrderDraftLinePrice,
  setOrderDraftAddress,
  setOrderDraftAdjustment,
  setOrderDraftProvenance,
  setOrderDraftSuppression,
} from "@/lib/api/generated/quarkino-operations";
import type { Operation } from "@/lib/api/operations";
import type { Body } from "@/lib/api/shapes";
import type { FormValues } from "@/lib/forms/types";
import { isoDayIn } from "@/lib/format";
import type { CustomDialogProps, PageParams } from "@/lib/pages/binding";
import { instantOf } from "@/lib/pages/instant";
import { usePage } from "@/lib/pages/PageProvider";

import { addressBindings, addressFields, heldAddress, sentAddress } from "./address";
import { PIECES, type FoundPiece } from "./desk";
import {
  couponFields,
  discountBindings,
  discountFields,
  finaliseFields,
  freeLineFields,
  linePriceFields,
  pieceFields,
  provenanceFields,
  suppressionFields,
  type DiscountMode,
} from "./dialog-fields";
import { DialogForm, takenOver, unsent } from "./DialogForm";
import { useDraftWrite, type DraftLine } from "./draft";
import { LookupField } from "./LookupField";
import { amount, fromMajor, moneyUnit, text, toMajor, type Order } from "./orders";

/** A form that changes a draft once, from the version it was opened on. */
function DraftForm<Sent>({
  draft,
  operation,
  params,
  body,
  onClose,
  ...form
}: Omit<React.ComponentProps<typeof DialogForm>, "onSubmit"> & {
  draft: Order;
  operation: Operation;
  params?: PageParams;
  body: (values: FormValues) => Sent;
}) {
  const write = useDraftWrite(draft);
  return (
    <DialogForm
      {...form}
      onClose={onClose}
      onSubmit={async (values) => {
        await write(operation, { params, body: body(values) });
        onClose();
      }}
    />
  );
}

const quantityOf = (values: FormValues) =>
  Number(values.quantity) > 0 ? { quantity: Number(values.quantity) } : {};

const useUnit = ({ currency = "" }: Order) => moneyUnit(currency, usePage().reading);

export function DraftAddressDialog({ record, onClose }: CustomDialogProps) {
  const draft = record as Order;
  return (
    <DraftForm
      id="draftAddress"
      draft={draft}
      operation={setOrderDraftAddress}
      fields={addressFields}
      bindings={addressBindings}
      initial={heldAddress(draft.shipTo)}
      body={(values): Body<"setOrderDraftAddress"> => ({
        address: sentAddress(values, draft.shipTo),
      })}
      onClose={onClose}
    />
  );
}

export function PieceDialog({ record, onClose }: CustomDialogProps) {
  const draft = record as Order;
  const { words } = usePage().reading;
  const write = useDraftWrite(draft);
  const [piece, setPiece] = React.useState<FoundPiece | null>(null);
  return (
    <DialogForm
      id="addPiece"
      bindings={pieceFields}
      initial={{ quantity: 1 }}
      onClose={onClose}
      onSubmit={async (values) => {
        if (!piece) throw unsent(words("piece-missing"));
        const { productEntryId, productUnitId } = piece;
        const body: Body<"addOrderDraftLine"> = {
          productEntryId,
          ...(productUnitId && { productUnitId }),
          ...quantityOf(values),
        };
        await write(addOrderDraftLine, { body });
        onClose();
      }}
    >
      <LookupField lookup={PIECES} value={piece} onChoose={setPiece} />
    </DialogForm>
  );
}

export function FreeLineDialog({ record, onClose }: CustomDialogProps) {
  const draft = record as Order;
  const { currency = "" } = draft;
  return (
    <DraftForm
      id="freeLine"
      draft={draft}
      operation={addOrderDraftFreeLine}
      bindings={freeLineFields(useUnit(draft))}
      initial={{ quantity: 1 }}
      body={(values): Body<"addOrderDraftFreeLine"> => ({
        title: text(values.title),
        description: text(values.description) || null,
        kind: text(values.kind),
        taxClassKey: text(values.taxClassKey),
        reason: text(values.reason),
        unitPriceCents: fromMajor(Number(values.unitPriceCents), currency),
        ...quantityOf(values),
      })}
      onClose={onClose}
    />
  );
}

/** Empty goes back to the catalogue's price, and zero is a price. */
export function LinePriceDialog({ record, onClose }: CustomDialogProps) {
  const { draft, ...line } = record as DraftLine;
  const { currency = "" } = draft;
  const { reading } = usePage();
  const agreed = line.overriddenUnitPriceCents;
  return (
    <DraftForm
      id="linePrice"
      draft={draft}
      values={{
        name: line.title,
        catalogue: amount(line.unitPriceCents, currency, reading) ?? "",
      }}
      operation={overrideOrderDraftLinePrice}
      params={{ lineId: line.id }}
      bindings={linePriceFields(useUnit(draft))}
      initial={{
        unitPriceCents: typeof agreed === "number" ? toMajor(agreed, currency) : null,
        reason: line.overrideReason ?? "",
      }}
      body={({ unitPriceCents, reason }): Body<"overrideOrderDraftLinePrice"> => ({
        unitPriceCents:
          typeof unitPriceCents === "number" ? fromMajor(unitPriceCents, currency) : null,
        reason: text(reason),
      })}
      onClose={onClose}
    />
  );
}

export function AdjustmentDialog({ record, onClose }: CustomDialogProps) {
  const draft = record as Order;
  const { currency = "", manualDiscountCents, manualDiscountReason } = draft;
  const { words } = usePage().reading;
  const unit = useUnit(draft);
  const [mode, setMode] = React.useState<DiscountMode>(manualDiscountCents ? "amount" : "percent");
  return (
    <DraftForm
      id="adjustment"
      formKey={mode}
      draft={draft}
      operation={setOrderDraftAdjustment}
      fields={discountFields(mode)}
      bindings={discountBindings(mode, unit)}
      initial={{
        amountCents: manualDiscountCents ? toMajor(manualDiscountCents, currency) : null,
        reason: manualDiscountReason ?? "",
      }}
      body={(values): Body<"setOrderDraftAdjustment"> => ({
        reason: text(values.reason),
        ...(mode === "percent"
          ? { percent: Number(values.percent) }
          : { amountCents: fromMajor(Number(values.amountCents), currency) }),
      })}
      onClose={onClose}
    >
      <ToggleGroup
        type="single"
        variant="segmented"
        aria-label={words("adjust.mode")}
        value={mode}
        onValueChange={(next) => {
          if (next === "percent" || next === "amount") setMode(next);
        }}
      >
        <ToggleGroupItem value="percent">{words("adjust.percent")}</ToggleGroupItem>
        <ToggleGroupItem value="amount">{words("adjust.amount")}</ToggleGroupItem>
      </ToggleGroup>
    </DraftForm>
  );
}

export function DraftCouponDialog({ record, onClose }: CustomDialogProps) {
  return (
    <DraftForm
      id="coupon"
      draft={record as Order}
      operation={attachOrderDraftCoupon}
      bindings={couponFields}
      body={({ code }): Body<"attachOrderDraftCoupon"> => ({ code: text(code) })}
      onClose={onClose}
    />
  );
}

export function ProvenanceDialog({ record, onClose }: CustomDialogProps) {
  const draft = record as Order;
  const was = { day: draft.effectiveAt ? isoDayIn(draft.effectiveAt) : "", locale: draft.locale };
  return (
    <DraftForm
      id="provenance"
      draft={draft}
      operation={setOrderDraftProvenance}
      bindings={provenanceFields}
      initial={{
        effectiveAt: was.day || null,
        locale: was.locale ?? undefined,
      }}
      body={(values): Body<"setOrderDraftProvenance"> => {
        const day = text(values.effectiveAt);
        const locale = text(values.locale);
        // A day the operator left alone keeps the time that came with it.
        return {
          ...(day !== was.day && { effectiveAt: day ? instantOf(day, "00:00") : null }),
          ...(locale && locale !== was.locale && { locale }),
        };
      }}
      onClose={onClose}
    />
  );
}

export function SuppressionDialog({ record, onClose }: CustomDialogProps) {
  const draft = record as Order;
  return (
    <DraftForm
      id="suppression"
      draft={draft}
      operation={setOrderDraftSuppression}
      bindings={suppressionFields}
      initial={{
        suppressed: draft.notificationsSuppressed ?? false,
        reason: draft.suppressionReason ?? "",
      }}
      body={(values): Body<"setOrderDraftSuppression"> => ({
        suppressed: values.suppressed === true,
        reason: text(values.reason),
      })}
      onClose={onClose}
    />
  );
}

/** What the customer agreed to, written down before the draft becomes an order. */
export function FinaliseDialog({ record, onClose }: CustomDialogProps) {
  const draft = record as Order;
  const { reading, t, tools } = usePage();
  const toast = useToast();
  const write = useDraftWrite(draft);
  return (
    <DialogForm
      id="finalise"
      values={{
        amount: amount(draft.totalCents, draft.currency, reading) ?? "",
        number: draft.orderNumber,
      }}
      bindings={finaliseFields}
      onClose={onClose}
      onSubmit={async (values) => {
        const body: Body<"finaliseOrderDraft"> = {
          consent: { channel: text(values.channel), docVersion: text(values.docVersion) },
        };
        const { order } = (await write(finaliseOrderDraft, { body, leaves: true })) as {
          order: Order;
        };
        toast({
          title: t("dialogs.finalise.toast", { number: order.orderNumber }),
          variant: "success",
        });
        onClose();
        tools.go("detail", { id: order.id });
        return takenOver();
      }}
    />
  );
}
