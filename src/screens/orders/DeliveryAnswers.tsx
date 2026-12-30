"use client";
import { CardContent } from "@/components/ui/card";
import { FactList } from "@/components/ui/fact-list";
import { BlockCard } from "@/lib/pages/block-card";
import { usePage } from "@/lib/pages/PageProvider";

import type { Order } from "./orders";

/** What the customer answered on the delivery form, by the questions its owner wrote. */
export function DeliveryAnswers({ record: { deliveryFormAnswers = [] } }: { record: Order }) {
  const { words } = usePage().reading;
  const said = (value: unknown): string | undefined => {
    if (value === null || value === undefined || value === "") return undefined;
    if (typeof value === "boolean") return words(value ? "answer-yes" : "answer-no");
    if (Array.isArray(value))
      return value
        .map((one) => said(one))
        .filter(Boolean)
        .join(", ");
    return typeof value === "object" ? JSON.stringify(value) : String(value);
  };
  return (
    <BlockCard>
      <CardContent>
        {deliveryFormAnswers.length === 0 ? (
          <p className="text-theme-sm text-foreground-muted">{words("no-answers")}</p>
        ) : (
          <FactList
            items={deliveryFormAnswers.map(({ key, label, value }) => ({
              id: key,
              label: label ?? key,
              value: said(value) && <bdi>{said(value)}</bdi>,
              missingReason: words("no-answers"),
            }))}
          />
        )}
      </CardContent>
    </BlockCard>
  );
}
