"use client";
import * as React from "react";

import { EmptyState } from "@/components/ui/empty-state";
import { listOrderPaymentLinks } from "@/lib/api/generated/quarkino-operations";
import { emptyListQuery } from "@/lib/api/list-query";
import type { Answer } from "@/lib/api/shapes";
import type { ColumnBindings, RowSource } from "@/lib/pages/binding";
import { usePage } from "@/lib/pages/PageProvider";
import { PageTable, useRows } from "@/lib/pages/PageTable";

import { config } from "./config";
import { amount, linkChip, type Order, type PaymentLink } from "./orders";

const detail = config.views.detail!;
const block =
  detail.kind === "detail"
    ? detail.tabs
        .flatMap((tab) => tab.main)
        .find((one) => one.id === "payment-links" && one.type === "table")
    : undefined;

const source: RowSource<PaymentLink> = {
  operation: listOrderPaymentLinks,
  pick: ({ links }: Answer<"listOrderPaymentLinks">) => links,
  rowId: ({ id }) => id,
  rowName: ({ id }) => id,
};

/**
 * The links an order can be paid with. A link has an amount and no currency: that
 * one is the order's, which is why this table is drawn here.
 */
export function PaymentLinks({ record: { currency } }: { record: Order }) {
  const { reading, t } = usePage();
  const [query, setQuery] = React.useState(() => emptyListQuery(10));
  const rows = useRows(source as RowSource<unknown>, query);
  const bindings = React.useMemo<ColumnBindings<PaymentLink>>(
    () => ({
      id: { value: ({ id }) => id },
      amt: { value: ({ amountCents }, words) => amount(amountCents, currency, words) },
      st: { value: ({ status }, words) => linkChip(status, words) },
      opened: { value: ({ useCount }) => useCount },
      until: { value: ({ expiresAt }) => expiresAt },
    }),
    [currency],
  );
  if (block?.type !== "table") return null;
  return (
    <PageTable
      source={source as RowSource<unknown>}
      columns={block.columns}
      bindings={bindings as ColumnBindings<unknown>}
      rowActions={block.rowActions}
      label={t(block.title!)}
      rows={rows}
      query={query}
      onQueryChange={setQuery}
      empty={<EmptyState title={reading.words("no-links")} action={null} />}
    />
  );
}
