"use client";
import { useTranslations } from "next-intl";

import { CardContent } from "@/components/ui/card";
import { FactList } from "@/components/ui/fact-list";
import type { CellValue, Reading } from "@/lib/pages/binding";
import { BlockCard } from "@/lib/pages/block-card";
import { Cell } from "@/lib/pages/cells";
import { usePage } from "@/lib/pages/PageProvider";
import type { ColumnKind } from "@/lib/pages/schema";

import { excessOf, unansweredRefund } from "./money-back";
import { amount, discountOf, type Order } from "./orders";

type Row = readonly [id: string, kind: ColumnKind, (order: Order, reading: Reading) => CellValue];

/** The config's rows, in its order and drawn as its kinds. */
const ROWS: readonly Row[] = [
  ["subtotal", "money", (o, r) => amount(o.subtotalCents, o.currency, r)],
  ["shipping", "money", (o, r) => amount(o.shippingCents, o.currency, r)],
  // An amount, and the code or reason it came from under it.
  ["discount", "text", discountOf],
  ["tax-included", "text", (o, r) => amount(o.vatCents, o.currency, r)],
  ["total", "money", (o, r) => amount(o.totalCents, o.currency, r)],
  ["paid", "money", (o, r) => amount(o.paidCents, o.currency, r)],
  ["owed", "money", (o, r) => amount(o.settlement?.owedCents, o.currency, r)],
];

/** What is said only of an order that has some of it. */
const SOMETIMES: readonly (readonly [id: string, (order: Order) => number | undefined])[] = [
  ["money.over", (o) => excessOf(o).total],
  ["money.back", (o) => o.refundedCents],
  ["money.silent", (o) => unansweredRefund(o)?.amountCents],
  ["money.held", (o) => o.moneyByHand?.heldCents],
  ["money.due", (o) => o.moneyByHand?.dueCents],
];

const label = (id: string) => `views.detail.tabs.overview.main.money.rows.${id}.label`;

/** The order's money, every amount as the server settled it. The panel adds none up. */
export function OrderMoney({ record: order }: { record: Order }) {
  const { reading, t } = usePage();
  const tPages = useTranslations("pages");
  const missingReason = tPages("not-set");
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
                missingReason,
              };
            }),
            ...SOMETIMES.flatMap(([id, of]) => {
              const cents = of(order);
              return cents
                ? [
                    {
                      id,
                      label: reading.words(id),
                      value: <Cell kind="money" value={amount(cents, order.currency, reading)} />,
                      missingReason,
                    },
                  ]
                : [];
            }),
          ]}
        />
      </CardContent>
    </BlockCard>
  );
}
