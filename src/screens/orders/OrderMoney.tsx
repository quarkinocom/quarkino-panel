"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { CardContent } from "@/components/ui/card";
import { FactList } from "@/components/ui/fact-list";
import { Skeleton } from "@/components/ui/skeleton";
import { getOrderEditPolicy } from "@/lib/api/generated/quarkino-operations";
import type { Answer } from "@/lib/api/shapes";
import type { CellValue, Reading, RecordSource } from "@/lib/pages/binding";
import { Cell } from "@/lib/pages/cells";
import type { ColumnKind } from "@/lib/pages/schema";
import { usePage, useRecord } from "@/lib/pages/PageProvider";
import { BlockCard } from "@/lib/pages/block-card";

import { amount, discountOf, isDraft, type Order } from "./orders";

type Row = readonly [id: string, kind: ColumnKind, (order: Order, reading: Reading) => CellValue];

/** The config's rows, in its order and drawn as its kinds. */
const ROWS: readonly Row[] = [
  ["subtotal", "money", (o, r) => amount(o.subtotalCents, o.currency, r)],
  ["shipping", "money", (o, r) => amount(o.shippingCents, o.currency, r)],
  // An amount, and the code or reason it came from under it.
  ["discount", "text", discountOf],
  ["tax", "text", (o, r) => amount(o.vatCents, o.currency, r)],
  ["total", "money", (o, r) => amount(o.totalCents, o.currency, r)],
  ["paid", "money", (o, r) => amount(o.paidCents, o.currency, r)],
];

const label = (id: string) => `views.detail.tabs.overview.main.money.rows.${id}.label`;

/**
 * The order's money, a label beside each amount, and what is still owed as the
 * server settles it. The order itself does not carry that, and the panel does not
 * work it out: where the server's answer cannot be read, the row is left out.
 */
export function OrderMoney({ record: order }: { record: Order }) {
  const { offered, reading, t } = usePage();
  const tPages = useTranslations("pages");
  const settled = offered(getOrderEditPolicy) && !isDraft(order);
  const source = React.useMemo<RecordSource<Answer<"getOrderEditPolicy">> | undefined>(
    () =>
      settled ? { operation: getOrderEditPolicy, params: () => ({ id: order.id }) } : undefined,
    [settled, order.id],
  );
  const { record: policy, isLoading } = useRecord(source);
  const owed = policy
    ? [
        {
          id: "owed",
          label: t(label("owed")),
          value: (
            <Cell
              kind="money"
              value={amount(policy.settlement.owedCents, order.currency, reading)}
            />
          ),
          missingReason: tPages("not-set"),
        },
      ]
    : isLoading
      ? [
          {
            id: "owed",
            label: t(label("owed")),
            value: <Skeleton className="h-4 w-20" />,
            missingReason: tPages("not-set"),
          },
        ]
      : [];
  return (
    <BlockCard>
      <CardContent>
        <FactList
          layout="aligned"
          items={[
            ...ROWS.map(([id, kind, value]) => {
              const read = value(order, reading);
              return {
                id,
                label: t(label(id)),
                value:
                  read === null || read === undefined ? undefined : (
                    <Cell kind={kind} value={read} />
                  ),
                missingReason: tPages("not-set"),
              };
            }),
            ...owed,
          ]}
        />
      </CardContent>
    </BlockCard>
  );
}
