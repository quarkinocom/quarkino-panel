"use client";
import { SkeletonText } from "@/components/ui/skeleton";
import { listPriceLists } from "@/lib/api/generated/quarkino-operations";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { useChoices } from "@/lib/pages/choices";
import { usePage } from "@/lib/pages/PageProvider";

import { DialogForm } from "./DialogForm";
import type { Entry, Price } from "./entries";
import { currencies, priceBody, priceFields, priceValues, split } from "./prices";

/** A price of the entry in one currency, new or already there. */
export function PriceDialog({ record, onClose }: CustomDialogProps) {
  const { offered } = usePage();
  const price = "currencyCode" in (record as Price | Entry) ? (record as Price) : undefined;
  const lists = offered(listPriceLists);
  const { byId, failed } = useChoices([{ id: "currencies", choices: currencies }]);
  const known = byId.currencies ?? [];
  const digits = known
    .map(({ value }) => split(value))
    .find(([code]) => code === price?.currencyCode)?.[1];

  return (
    <DialogForm
      id="price"
      about={record}
      // The digits first: without them an amount would be a hundred times another.
      ready={known.length > 0 || failed}
      onClose={onClose}
      initial={price && digits !== undefined ? priceValues(price, digits) : undefined}
      bindings={priceFields(known, lists)}
      request={(values) => ({
        body: priceBody(lists ? values : { ...values, priceListId: price?.priceListId }, price),
      })}
    >
      {known.length === 0 && !failed && <SkeletonText lines={3} />}
    </DialogForm>
  );
}
