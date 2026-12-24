"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { CardContent } from "@/components/ui/card";
import { FactList } from "@/components/ui/fact-list";
import { SkeletonText } from "@/components/ui/skeleton";
import { getInventoryItemWarranty } from "@/lib/api/generated/quarkino-operations";
import type { Answer } from "@/lib/api/shapes";
import { formatDate } from "@/lib/format";
import { ReadFailure } from "@/lib/pages/blocks";
import { usePage, useRecord } from "@/lib/pages/PageProvider";
import { BlockCard } from "@/lib/pages/block-card";

type Registered = Answer<"getInventoryItemWarranty">["warranty"];

/** The warranty registered on the piece. Most have none, which the server says with a 404. */
export function Warranty() {
  const { reading, t } = usePage();
  const { locale, words } = reading;
  const tPages = useTranslations("pages");
  const { record, error, refetch } = useRecord<Registered>({
    operation: getInventoryItemWarranty,
    pick: (answer: Answer<"getInventoryItemWarranty">) => answer.warranty,
  });
  if (!record) {
    if (error?.status === 404)
      return <p className="text-theme-sm text-foreground-muted">{words("no-warranty")}</p>;
    return error ? (
      <ReadFailure error={error} onRetry={() => void refetch()} />
    ) : (
      <SkeletonText lines={4} />
    );
  }
  const day = (value: string) => formatDate(value, { locale });
  const facts = {
    "registered-with": record.email,
    order: record.orderId,
    cover: words("cover", {
      months: record.months,
      from: day(record.startsAt),
      to: day(record.endsAt),
    }),
    "registered-on": day(record.registeredAt),
  };
  return (
    <BlockCard>
      <CardContent>
        <FactList
          items={Object.entries(facts).map(([id, value]) => ({
            id,
            label: t(`views.item.tabs.warranty.main.warranty-registration.rows.${id}.label`),
            value,
            missingReason: tPages("not-set"),
          }))}
        />
      </CardContent>
    </BlockCard>
  );
}
