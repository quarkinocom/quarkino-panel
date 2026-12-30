import { listCurrencies, listPriceLists } from "@/lib/api/generated/quarkino-operations";
import type { Body, Row } from "@/lib/api/shapes";
import { majorToMinorUnits, minorToMajorUnits } from "@/lib/format";
import type { FormValues } from "@/lib/forms/types";
import type { ChoiceSource, FieldBindings, FieldChoice } from "@/lib/pages/binding";

import type { Price } from "./entries";

type Currency = Row<"listCurrencies", "currencies">;

/** With the digits of its smallest unit, which only the instance's own list has. */
export const currencies: ChoiceSource = {
  operation: listCurrencies,
  choice: ({ code, name, minorUnit, isActive }: Currency) =>
    isActive === false ? null : { value: `${code}:${minorUnit}`, label: `${name} · ${code}` },
};
const priceLists: ChoiceSource = {
  operation: listPriceLists,
  choice: ({ id, name, currencyCode }: Row<"listPriceLists", "priceLists">) => ({
    value: id,
    label: `${name} · ${currencyCode}`,
  }),
};

export const split = (chosen: unknown): [code: string, digits: number] => {
  const [code = "", digits = "2"] = String(chosen ?? "").split(":");
  return [code, Number(digits)];
};

/** What the form opens on, once the currency's digits are known. */
export function priceValues(price: Price, digits: number): FormValues {
  const major = (minor: number | null | undefined) =>
    typeof minor === "number" ? minorToMajorUnits(minor, price.currencyCode, digits) : null;
  return {
    currency: `${price.currencyCode}:${digits}`,
    priceListId: price.priceListId,
    amount: major(price.amountMinor),
    compareAt: major(price.compareAtMinor),
    validFrom: price.validFrom,
    validTo: price.validTo,
  };
}

/** The whole price: one part left out is one the server clears. */
export function priceBody(values: FormValues, price?: Price): Body<"setEntryPrice"> {
  const [currencyCode, digits] = split(values.currency);
  const minor = (value: unknown) =>
    typeof value === "number" ? majorToMinorUnits(value, currencyCode, digits) : null;
  const text = (value: unknown) => (typeof value === "string" && value ? value : null);
  return {
    currencyCode,
    amountMinor: minor(values.amount) ?? 0,
    compareAtMinor: minor(values.compareAt),
    priceListId: text(values.priceListId),
    validFrom: text(values.validFrom),
    validTo: text(values.validTo),
    // No field of its own here, and gone if it is not said again.
    productUnitId: price?.productUnitId ?? null,
  };
}

/** `lists` where the operator may read them. */
export const priceFields = (known: FieldChoice[], lists: boolean): FieldBindings => ({
  cur: { name: "currency", errors: ["currencyCode"], options: () => known },
  ...(lists && { list: { name: "priceListId", choices: priceLists } }),
  amt: {
    name: "amount",
    errors: ["amountMinor", "price.negative", "money.amount_too_large"],
    rules: { min: 0 },
  },
  cmp: {
    name: "compareAt",
    errors: ["compareAtMinor", "price.compare_at_below_price"],
    rules: { min: 0 },
  },
  from: { name: "validFrom" },
  until: { name: "validTo", errors: ["price.window_inverted"] },
});
