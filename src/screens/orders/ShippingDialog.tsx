"use client";
import * as React from "react";

import { SkeletonText } from "@/components/ui/skeleton";
import {
  getShippingMethodAvailability,
  listShippingMethods,
  setOrderDraftShipping,
} from "@/lib/api/generated/quarkino-operations";
import { emptyListQuery } from "@/lib/api/list-query";
import type { Answer, Body, Row } from "@/lib/api/shapes";
import type { CustomDialogProps, FieldChoice, RecordSource, RowSource } from "@/lib/pages/binding";
import { ReadFailure } from "@/lib/pages/blocks";
import { formatDay } from "@/lib/format";
import { Note } from "@/lib/pages/PageDialogs";
import { usePage, useRecord } from "@/lib/pages/PageProvider";
import { useRows } from "@/lib/pages/PageTable";

import { methodBindings, methodFields, NOTHING, slotBindings, slotFields } from "./dialog-fields";
import { DialogForm, takenOver } from "./DialogForm";
import { useDraftWrite } from "./draft";
import { text, type Order } from "./orders";

type Method = Row<"listShippingMethods", "methods">;
type Days = Answer<"getShippingMethodAvailability">["days"];

const METHODS: RowSource<Method> = {
  operation: listShippingMethods,
  rowId: ({ id }) => id,
  rowName: ({ title }) => title,
};
const EVERY = emptyListQuery(100);
/** Between a day and a slot, neither of which has one. */
const AND = "|";

/** How a draft is sent, and when, where the method has slots to choose from. */
export function ShippingDialog({ record, onClose }: CustomDialogProps) {
  const draft = record as Order;
  const { reading } = usePage();
  const { words, locale } = reading;
  const write = useDraftWrite(draft);
  const [method, setMethod] = React.useState<Method>();
  const methods = useRows(METHODS as RowSource<unknown>, EVERY);
  const days = useRecord<Days>(
    React.useMemo<RecordSource<Days> | undefined>(
      () =>
        method && {
          operation: getShippingMethodAvailability,
          params: () => ({ methodId: method.id }),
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
            shippingMethodId: method.id,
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

  const every = methods.result?.items as readonly Method[] | undefined;
  const offered = every?.filter(({ enabled }) => enabled) ?? [];
  const current = offered.find(({ title }) => title === draft.shippingMethodTitle);
  return (
    <DialogForm
      key="method"
      id="shipping"
      fields={methodFields}
      bindings={methodBindings([
        ...offered.map(({ id, title }) => ({ value: id, label: title })),
        { value: NOTHING, label: words("ship.none") },
      ])}
      initial={{ shippingMethodId: current?.id }}
      onClose={onClose}
      onSubmit={(values) => {
        const chosen = offered.find(({ id }) => id === values.shippingMethodId);
        if (chosen?.requiresSlot) {
          setMethod(chosen);
          return takenOver();
        }
        return save({ shippingMethodId: chosen?.id ?? null });
      }}
      instead={
        every ? undefined : methods.error ? (
          <ReadFailure error={methods.error} onRetry={() => void methods.refetch()} />
        ) : (
          <SkeletonText lines={3} />
        )
      }
    />
  );
}
