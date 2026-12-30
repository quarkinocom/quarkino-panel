"use client";
import { Alert } from "@/components/ui/alert";
import { listCurrencies } from "@/lib/api/generated/quarkino-operations";
import type { Answer } from "@/lib/api/shapes";
import type { RecordSource } from "@/lib/pages/binding";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import type { Entry } from "./entries";

/** The base price is a bare figure in the instance's own currency. */
const OWN_CURRENCY: RecordSource<string> = {
  operation: listCurrencies,
  pick: ({ currencies }: Answer<"listCurrencies">) =>
    currencies.find(({ isDefault }) => isDefault)?.code,
};

/** What a currency with no price of its own is worked out from. */
export function BasePrice({ record: { data } }: { record: Entry }) {
  const { offered, reading, t } = usePage();
  const { record: currency } = useRecord(offered(listCurrencies) ? OWN_CURRENCY : undefined);
  const base = data?.price_cents;
  const block = "views.detail.tabs.prices.main.base-price";
  return (
    <Alert
      variant="info"
      title={
        currency && typeof base === "number"
          ? reading.words("base-price-is", { amount: reading.money(base, currency) })
          : t(`${block}.title`)
      }
      message={t(`${block}.body`)}
    />
  );
}
