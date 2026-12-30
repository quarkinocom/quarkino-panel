"use client";
import * as React from "react";

import { countWalletDeposits } from "@/lib/api/generated/quarkino-operations";
import type { ListQuery } from "@/lib/api/list-query";
import type { Answer } from "@/lib/api/shapes";
import { instantsOf } from "@/lib/instant";
import type { RecordSource } from "@/lib/pages/binding";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import { WalletOwner } from "../wallets/WalletOwner";

/** What the count takes, of all the list is asked with. */
const COUNTED = ["status", "userId", "productKey", "method"] as const;

/** Whose deposits, and how many there are: the list pages by cursor and cannot say. */
export function DepositsAbove(props: {
  query: ListQuery;
  onQueryChange: (next: ListQuery) => void;
}) {
  const { reading } = usePage();
  const { filters, range } = props.query;
  const asked = JSON.stringify({
    ...Object.fromEntries(
      COUNTED.flatMap((key) => {
        const value = filters?.[key];
        return typeof value === "string" && value ? [[key, value]] : [];
      }),
    ),
    ...instantsOf(range ?? {}),
  });
  const { record } = useRecord<Answer<"countWalletDeposits">>(
    React.useMemo<RecordSource<Answer<"countWalletDeposits">>>(
      () => ({ operation: countWalletDeposits, query: () => JSON.parse(asked) }),
      [asked],
    ),
  );
  return (
    <div className="flex flex-col gap-3">
      <WalletOwner {...props} />
      {record && (
        <p className="text-theme-sm text-foreground-muted" aria-live="polite">
          {reading.words("count", { count: record.count })}
        </p>
      )}
    </div>
  );
}
