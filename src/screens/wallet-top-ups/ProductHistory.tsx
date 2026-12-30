"use client";
import type { Answer } from "@/lib/api/shapes";
import { usePage } from "@/lib/pages/PageProvider";

import { RecordHistory, type AuditLog } from "../audit/RecordHistory";

const figure = (log: AuditLog, key: string): number | null => {
  const value = (log.metadata as Record<string, unknown> | null | undefined)?.[key];
  return typeof value === "number" ? value : null;
};

/** What the product was worth after each change. */
export function ProductHistory({ record: product }: { record: Answer<"getWalletTopUpProduct"> }) {
  const { money, words } = usePage().reading;
  // Neither currency ever changes, so an old amount is in the product's own.
  const { currencyCode, priceCurrencyCode = currencyCode } = product;
  return (
    <RecordHistory
      targetType="wallet_top_up_product"
      targetId={product.key}
      title={(log, name) => words(log.action.endsWith(".create") ? "made" : "changed", { name })}
      detail={(log) => {
        const credit = figure(log, "creditMinor");
        const price = figure(log, "priceMinor");
        return credit === null || price === null
          ? null
          : words("amounts", {
              credit: money(credit, currencyCode),
              price: money(price, priceCurrencyCode),
            });
      }}
    />
  );
}
