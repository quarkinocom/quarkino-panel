"use client";
import { CardContent } from "@/components/ui/card";
import { FactList, type Fact } from "@/components/ui/fact-list";
import type { Reading } from "@/lib/pages/binding";
import { BlockCard } from "@/lib/pages/block-card";
import { Cell } from "@/lib/pages/cells";
import { usePage } from "@/lib/pages/PageProvider";

import type { Claim } from "./claims";

const PARTS = {
  items: "itemsMinor",
  shipping: "shippingMinor",
  total: "totalMinor",
  card: "cardMinor",
  wallet: "walletMinor",
} as const;
type Part = keyof typeof PARTS;

/** What accepting the return as it stands would give back, each part the server's own. */
export const backFacts = (
  { refundIfAccepted: back, currency }: Claim,
  { money, words }: Reading,
  parts: readonly Part[],
): Fact[] =>
  back && currency
    ? parts.map((part) => ({
        id: part,
        label: words(`back.${part}`),
        value: <Cell kind="money" value={money(back[PARTS[part]], currency)} />,
        missingReason: words("back.over"),
      }))
    : [];

/** Beside the decision, until the return is over. */
export function RefundIfAccepted({ record }: { record: Claim }) {
  const { reading } = usePage();
  const facts = backFacts(record, reading, ["items", "shipping", "total", "card", "wallet"]);
  return (
    <BlockCard>
      <CardContent>
        {facts.length > 0 ? (
          <FactList layout="aligned" items={facts} />
        ) : (
          <p className="text-theme-sm text-foreground-muted">{reading.words("back.over")}</p>
        )}
      </CardContent>
    </BlockCard>
  );
}
