"use client";
import * as React from "react";

import { CardContent } from "@/components/ui/card";
import { ErrorState } from "@/components/ui/error-state";
import { Item, ItemContent, ItemDescription, ItemGroup, ItemTitle } from "@/components/ui/item";
import { RelativeTime } from "@/components/ui/relative-time";
import { Skeleton } from "@/components/ui/skeleton";
import { listAuditLogs } from "@/lib/api/generated/quarkino-operations";
import type { Answer, Row } from "@/lib/api/shapes";
import type { RecordSource } from "@/lib/pages/binding";
import { BlockCard } from "@/lib/pages/block-card";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

type Log = Row<"listAuditLogs", "logs">;
type Product = Answer<"getWalletTopUpProduct">;

/** As many changes as one page of the log holds: a product is changed a few times in its life. */
const MOST = "100";

const figure = (log: Log, key: string): number | null => {
  const value = (log.metadata as Record<string, unknown> | null | undefined)?.[key];
  return typeof value === "number" ? value : null;
};

/** What the product was worth after each change, as the audit log keeps it. */
export function ProductHistory({ record: product }: { record: Product }) {
  const { offered, reading } = usePage();
  const { money, words } = reading;
  const readable = offered(listAuditLogs);
  const { key, currencyCode } = product;
  const pricedIn = product.priceCurrencyCode ?? currencyCode;
  const {
    record: logs,
    error,
    refetch,
  } = useRecord<readonly Log[]>(
    React.useMemo<RecordSource<readonly Log[]> | undefined>(
      () =>
        readable
          ? {
              operation: listAuditLogs,
              query: () => ({
                targetType: "wallet_top_up_product",
                targetId: key,
                pageSize: MOST,
              }),
              pick: (answer: Answer<"listAuditLogs">) => answer.logs,
            }
          : undefined,
      [readable, key],
    ),
  );
  // Neither currency ever changes, so an old amount is in the product's own.
  const amounts = (log: Log) => {
    const credit = figure(log, "creditMinor");
    const price = figure(log, "priceMinor");
    return credit === null || price === null
      ? null
      : words("amounts", { credit: money(credit, currencyCode), price: money(price, pricedIn) });
  };
  const said = (body: string) => <p className="text-theme-sm text-foreground-muted">{body}</p>;
  return (
    <BlockCard>
      <CardContent>
        {!readable ? (
          said(words("history-hidden"))
        ) : error && !logs ? (
          <ErrorState message={error.message} onRetry={() => void refetch()} />
        ) : !logs ? (
          <Skeleton className="h-24 w-full" />
        ) : logs.length === 0 ? (
          said(words("no-history"))
        ) : (
          <ItemGroup separated>
            {logs.map((log) => (
              <Item key={log.id}>
                <ItemContent>
                  <ItemTitle>
                    {words(log.action.endsWith(".create") ? "made" : "changed", {
                      name: log.actor?.displayName ?? words("somebody"),
                    })}
                  </ItemTitle>
                  <ItemDescription>{amounts(log)}</ItemDescription>
                </ItemContent>
                <RelativeTime value={log.createdAt} />
              </Item>
            ))}
          </ItemGroup>
        )}
      </CardContent>
    </BlockCard>
  );
}
