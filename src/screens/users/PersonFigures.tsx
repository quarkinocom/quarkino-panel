"use client";
import { Card } from "@/components/ui/card";
import { Heading } from "@/components/ui/heading-level";
import { SkeletonText } from "@/components/ui/skeleton";
import { getUser } from "@/lib/api/generated/quarkino-operations";
import type { Answer } from "@/lib/api/shapes";
import { formatNumber } from "@/lib/format";
import type { RecordSource } from "@/lib/pages/binding";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import { figuresOf, type Summaries } from "./summaries";

const source: RecordSource<Summaries> = {
  operation: getUser,
  pick: ({ summaries }: Answer<"getUser">) => summaries ?? {},
};

/**
 * What the modules say of this person. A module that is off, or whose page this
 * operator may not read, says nothing, and has no card. Each currency is a line
 * of its own: two are never added.
 */
export function PersonFigures() {
  const { reading } = usePage();
  const { locale, money, words } = reading;
  const { record, isPending } = useRecord(source);
  if (isPending) return <SkeletonText lines={2} />;
  const { orders, spent, wallet } = figuresOf(record ?? {});
  const cards: [id: "orders" | "spent" | "wallet", lines: string[], under?: string][] = [
    ...(orders === null
      ? []
      : [["orders", [formatNumber(orders, { locale })]] as ["orders", string[]]]),
    ...(spent.length === 0
      ? []
      : [
          [
            "spent",
            spent.map(({ currency, minor }) => money(minor, currency)),
            spent
              .filter(({ back }) => back > 0)
              .map(({ currency, back }) => words("refunded", { amount: money(back, currency) }))
              .join(" · "),
          ] as ["spent", string[], string],
        ]),
    ...(wallet.length === 0
      ? []
      : [
          ["wallet", wallet.map(({ currency, minor }) => money(minor, currency))] as [
            "wallet",
            string[],
          ],
        ]),
  ];
  if (cards.length === 0) return null;
  return (
    <div className="@container">
      <div className="grid grid-cols-1 gap-4 @sm:grid-cols-2 @3xl:grid-cols-3">
        {cards.map(([id, lines, under]) => (
          <Card key={id} className="gap-1 px-4 py-3">
            <Heading className="text-theme-xs text-foreground-muted font-medium">
              {words(id)}
            </Heading>
            {lines.map((line) => (
              <bdi key={line} className="text-foreground text-lg font-semibold break-words">
                {line}
              </bdi>
            ))}
            {under && <span className="text-theme-xs text-foreground-muted">{under}</span>}
          </Card>
        ))}
      </div>
    </div>
  );
}
