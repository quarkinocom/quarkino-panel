"use client";
import * as React from "react";

import { SkeletonText } from "@/components/ui/skeleton";
import {
  getShippingMethodAvailability,
  listOrderDraftShippingOptions,
  setOrderDraftShipping,
} from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body } from "@/lib/api/shapes";
import type { CustomDialogProps, FieldChoice, RecordSource } from "@/lib/pages/binding";
import { ReadFailure } from "@/lib/pages/blocks";
import { formatDay } from "@/lib/format";
import { Note } from "@/lib/pages/PageDialogs";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import { methodBindings, methodFields, NOTHING, slotBindings, slotFields } from "./dialog-fields";
import { DialogForm, takenOver } from "./DialogForm";
import { useDraftWrite } from "./draft";
import { amount, text, type Order } from "./orders";

type Options = Answer<"listOrderDraftShippingOptions">;
type Offer = Options["offers"][number];
type Days = Answer<"getShippingMethodAvailability">["days"];

const OPTIONS: RecordSource<Options> = { operation: listOrderDraftShippingOptions };
/** Between a day and a slot, neither of which has one. */
const AND = "|";

/**
 * How a draft is sent, and when, where the method has slots to choose from. Only
 * the methods this draft may take are offered, each at what it would cost it.
 */
export function ShippingDialog({ record, onClose }: CustomDialogProps) {
  const draft = record as Order;
  const { reading } = usePage();
  const { words, locale } = reading;
  const write = useDraftWrite(draft);
  const [method, setMethod] = React.useState<Offer>();
  const options = useRecord(OPTIONS);
  const days = useRecord<Days>(
    React.useMemo<RecordSource<Days> | undefined>(
      () =>
        method && {
          operation: getShippingMethodAvailability,
          params: () => ({ methodId: method.methodId }),
          pick: (answer: Answer<"getShippingMethodAvailability">) => answer.days,
        },
      [method],
    ),
  );

  const save = async (body: Body<"setOrderDraftShipping">) => {
    await write(setOrderDraftShipping, { body });
    onClose();
  };

  if (method) {
    const slots = (days.record ?? []).flatMap(({ date, slots: own }) =>
      own.flatMap(({ slotId, label, startTime, endTime, remaining, enabled }): FieldChoice[] =>
        enabled && remaining > 0
          ? [
              {
                value: `${date}${AND}${slotId}`,
                label: [
                  formatDay(date, { locale }),
                  label ?? `${startTime}–${endTime}`,
                  words("ship.left", { count: remaining }),
                ].join(" · "),
              },
            ]
          : [],
      ),
    );
    return (
      <DialogForm
        // Another form than the one before it, with nothing of its values.
        key="slot"
        id="shipping"
        fields={slotFields}
        bindings={slotBindings([{ value: NOTHING, label: words("ship.no-slot") }, ...slots])}
        onClose={onClose}
        onSubmit={(values) => {
          const [deliveryDate, deliverySlotId] = text(values.slot).split(AND);
          return save({
            shippingMethodId: method.methodId,
            shippingMethodKey: method.methodKey,
            ...(deliverySlotId && { deliveryDate, deliverySlotId }),
          });
        }}
        instead={
          days.record ? undefined : days.error ? (
            <ReadFailure error={days.error} onRetry={() => void days.refetch()} />
          ) : (
            <SkeletonText lines={3} />
          )
        }
      >
        <Note tone="info">{method.title}</Note>
      </DialogForm>
    );
  }

  const asked = options.record;
  const offered = asked ? [...asked.offers, ...asked.pickup] : [];
  const current = offered.find(({ methodId }) => methodId === draft.shippingMethodId);
  const nothing = !asked
    ? null
    : !asked.needsShipping
      ? words("ship.not-needed")
      : asked.addressMissing && offered.length === 0
        ? words("ship.no-address")
        : offered.length === 0
          ? asked.unavailableReason || words("ship.nothing")
          : null;
  return (
    <DialogForm
      key="method"
      id="shipping"
      fields={methodFields}
      bindings={methodBindings([
        ...offered.map(({ methodId, title, amountMinor, currencyCode }) => ({
          value: methodId,
          label: `${title} · ${
            amountMinor === 0
              ? words("ship.free")
              : (amount(amountMinor, currencyCode, reading) ?? "")
          }`,
        })),
        { value: NOTHING, label: words("ship.none") },
      ])}
      initial={{ shippingMethodId: current?.methodId }}
      onClose={onClose}
      onSubmit={(values) => {
        const chosen = offered.find(({ methodId }) => methodId === values.shippingMethodId);
        if (chosen?.requiresSlot) {
          setMethod(chosen);
          return takenOver();
        }
        return save(
          chosen
            ? { shippingMethodId: chosen.methodId, shippingMethodKey: chosen.methodKey }
            : { shippingMethodId: null },
        );
      }}
      instead={
        asked ? (
          nothing && !draft.shippingMethodTitle ? (
            <Note tone="info">{nothing}</Note>
          ) : undefined
        ) : options.error ? (
          <ReadFailure error={options.error} onRetry={() => void options.refetch()} />
        ) : (
          <SkeletonText lines={3} />
        )
      }
    >
      {nothing && <Note tone="info">{nothing}</Note>}
    </DialogForm>
  );
}
