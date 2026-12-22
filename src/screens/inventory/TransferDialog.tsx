"use client";
import * as React from "react";

import { isAppError, type AppError } from "@/lib/api/app-error";
import { transferProductUnitStock } from "@/lib/api/generated/quarkino-operations";
import type { Body } from "@/lib/api/shapes";
import type { CustomDialogProps, FieldBindings } from "@/lib/pages/binding";
import { Note } from "@/lib/pages/PageDialogs";
import { usePage } from "@/lib/pages/PageProvider";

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

const fields: FieldBindings = {
  from: { name: FROM, rules: { minLength: 1, maxLength: 64 } },
  to: { name: TO, rules: { minLength: 1, maxLength: 64 } },
  qty: { name: "quantity", rules: { min: 1, max: MOST } },
  note: { name: "note", required: false, rules: { maxLength: NOTE } },
};

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");

/** The server read it and said no. A 408 is a wait that ran out, which says nothing. */
const wasRefused = (error: unknown) =>
  isAppError(error) && error.status >= 400 && error.status < 500 && error.status !== 408;

/**
 * One unit's stock, moved from one location to another. The unit's total does
 * not change: one location gives and the other takes, in one write.
 *
 * No read lists the locations or what each holds, so they are named by id and
 * the server alone knows whether the first holds enough. Each attempt carries a
 * key, so the same move sent again after no answer is made once.
 */
export function TransferDialog({ record, onClose }: CustomDialogProps) {
  const unit = record as Unit | Listed;
  const { perform, reading } = usePage();
  const { words } = reading;
  const title = useProductTitle();
  const [silent, setSilent] = React.useState(false);
  const name = unitName(unit, reading, "product" in unit ? unit.product?.title : title);

  /** A refusal, said in the panel's words where it names what it is about. */
  const explained = (error: AppError): AppError => {
    if (error.fields?.toLocationId)
      return { ...error, fields: { toLocationId: words("transfer-same") } };
    if (error.fields?.quantity) return { ...error, fields: { quantity: words("transfer-short") } };
    if (error.key === "inventory.location_not_found")
      return { ...error, message: words("transfer-no-place") };
    return error;
  };

  return (
    <DialogForm
      id="transfer"
      values={{ name }}
      bindings={fields}
      onClose={onClose}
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
        try {
          await perform(transferProductUnitStock, { body });
        } catch (error) {
          setSilent(!wasRefused(error));
          throw isAppError(error) ? explained(error) : error;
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
