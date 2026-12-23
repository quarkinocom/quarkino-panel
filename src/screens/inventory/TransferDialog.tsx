"use client";
import * as React from "react";

import { SkeletonText } from "@/components/ui/skeleton";
import { isAppError, type AppError } from "@/lib/api/app-error";
import {
  listStockLocations,
  transferProductUnitStock,
} from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body } from "@/lib/api/shapes";
import type {
  CustomDialogProps,
  FieldBindings,
  FieldChoice,
  RecordSource,
} from "@/lib/pages/binding";
import { ReadFailure } from "@/lib/pages/blocks";
import { Note } from "@/lib/pages/PageDialogs";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import { DialogForm, unsent } from "../orders/DialogForm";
import { useProductTitle } from "./ProductName";
import { unitName, type Listed, type Unit } from "./stock";

/** The contract's own bounds. */
const MOST = 1_000_000;
const NOTE = 500;

type Sent = keyof Body<"transferProductUnitStock">;
/** The request's own names, where a refusal about a location lands. */
const FROM: Sent = "fromLocationId";
const TO: Sent = "toLocationId";

type Location = Answer<"listStockLocations">["locations"][number];

/** The operator's organisations' locations, the default first, as the server orders them. */
const LOCATIONS: RecordSource<Location[]> = {
  operation: listStockLocations,
  pick: ({ locations }: Answer<"listStockLocations">) => locations,
};

const fieldsFor = (choices: FieldChoice[]): FieldBindings => ({
  from: { name: FROM, options: () => choices },
  to: { name: TO, options: () => choices },
  qty: { name: "quantity", rules: { min: 1, max: MOST } },
  note: { name: "note", required: false, rules: { maxLength: NOTE } },
});

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");

/** The server read it and said no. A 408 is a wait that ran out, which says nothing. */
const wasRefused = (error: unknown) =>
  isAppError(error) && error.status >= 400 && error.status < 500 && error.status !== 408;

/**
 * One unit's stock, moved from one location to another. The unit's total does
 * not change: one location gives and the other takes, in one write.
 *
 * The locations are the server's list, the default first; what each holds is
 * not listed, so the server alone knows whether the first holds enough. Each
 * attempt carries a key, so the same move sent again after no answer is made
 * once, and a location it already named stays offered even if the list no
 * longer has it.
 */
export function TransferDialog({ record, onClose }: CustomDialogProps) {
  const unit = record as Unit | Listed;
  const { offered, perform, reading } = usePage();
  const { words } = reading;
  const title = useProductTitle();
  const [silent, setSilent] = React.useState(false);
  /** The locations the last attempt named, kept for the same one sent again. */
  const [named, setNamed] = React.useState<string[]>([]);
  const name = unitName(unit, reading, "product" in unit ? unit.product?.title : title);
  const mayList = offered(listStockLocations);
  const { record: locations, error, refetch } = useRecord(mayList ? LOCATIONS : undefined);

  const listed = locations ?? [];
  const choices: FieldChoice[] = [
    ...listed.map(({ id, name: called, isDefault }) => ({
      value: id,
      label: isDefault ? words("location-default", { name: called }) : called,
    })),
    ...named
      .filter((id, at) => named.indexOf(id) === at && !listed.some((one) => one.id === id))
      .map((id) => ({ value: id, label: words("location-unlisted", { id }) })),
  ];
  // Both ends are in the unit's own organisation. A unit does not say which that
  // is, so the first location of an organisation with somewhere else to move to
  // is the default pair; the server refuses any other pair it cannot make.
  const sameOrganisation = (one: Location) =>
    listed.find((other) => other.id !== one.id && other.organizationId === one.organizationId);
  const first = listed.find(sameOrganisation);
  const second = first && sameOrganisation(first);

  /** A refusal, said in the panel's words where it names what it is about. */
  const explained = (failure: AppError): AppError => {
    if (failure.fields?.toLocationId)
      return { ...failure, fields: { toLocationId: words("transfer-same") } };
    if (failure.fields?.quantity)
      return { ...failure, fields: { quantity: words("transfer-short") } };
    if (failure.key === "inventory.location_not_found") {
      void refetch();
      return { ...failure, message: words("transfer-no-place") };
    }
    return failure;
  };

  const instead = !mayList ? (
    <Note tone="info">{words("locations-hidden")}</Note>
  ) : error ? (
    <ReadFailure error={error} onRetry={() => void refetch()} />
  ) : locations === undefined ? (
    <SkeletonText lines={4} />
  ) : listed.length === 0 && named.length === 0 ? (
    <Note tone="info">{words("no-locations")}</Note>
  ) : first === undefined && named.length === 0 ? (
    <Note tone="info">{words("one-location")}</Note>
  ) : undefined;

  return (
    <DialogForm
      id="transfer"
      values={{ name }}
      bindings={fieldsFor(choices)}
      initial={{ [FROM]: first?.id, [TO]: second?.id }}
      onClose={onClose}
      instead={instead}
      // The values come under the request's names, as the bindings give them.
      onSubmit={async (values) => {
        const from = text(values[FROM]);
        const to = text(values[TO]);
        const quantity = Number(values.quantity);
        // The server refuses it too; said here, nothing is sent for it.
        if (from === to)
          throw {
            ...unsent(words("transfer-same")),
            fields: { toLocationId: words("transfer-same") },
          };
        const note = text(values.note);
        const body: Body<"transferProductUnitStock"> = {
          productUnitId: unit.id,
          fromLocationId: from,
          toLocationId: to,
          quantity,
          ...(note && { note }),
        };
        setNamed([from, to]);
        try {
          await perform(transferProductUnitStock, { body });
        } catch (failure) {
          setSilent(!wasRefused(failure));
          throw isAppError(failure) ? explained(failure) : failure;
        }
        onClose();
      }}
    >
      {silent && (
        <div role="alert">
          <Note tone="warning">{words("transfer-unanswered")}</Note>
        </div>
      )}
    </DialogForm>
  );
}
