"use client";
import * as React from "react";

import { Alert } from "@/components/ui/alert";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
} from "@/components/ui/item";
import { SkeletonText } from "@/components/ui/skeleton";
import { createTaxRate } from "@/lib/api/generated/quarkino-operations";
import { formatDate } from "@/lib/format";
import { BlockCard } from "@/lib/pages/block-card";
import { ReadFailure } from "@/lib/pages/blocks";
import { Chips } from "@/lib/pages/cells";
import { usePage, useRecord } from "@/lib/pages/PageProvider";
import Link from "next/link";

import { percent } from "./percent";
import { allRates, className, ratesBeside, unfollowed, zoneName, type Rate } from "./rates";
import { period, standing } from "./standing";

function Gaps({ rates }: { rates: readonly Rate[] }) {
  const { offered, reading, viewHref } = usePage();
  const { words, locale } = reading;
  return rates.map((rate) => (
    <Alert
      key={rate.id}
      variant="warning"
      title={words("gap-title", {
        date: formatDate(rate.validTo!, { locale }),
        class: className(rate.taxClassKey, undefined, reading),
        zone: zoneName(rate.taxZoneKey, undefined, reading),
      })}
      message={words("gap-body", { name: rate.name })}
      link={
        offered(createTaxRate)
          ? {
              href: `${viewHref("rateForm")}?${new URLSearchParams({ from: rate.id })}`,
              text: words("make-next"),
            }
          : undefined
      }
    />
  ));
}

/** Every rate that ends with none after it, said above the rates. */
export function AllGaps() {
  const { record } = useRecord(allRates);
  const [now] = React.useState(() => Date.now());
  return record ? <Gaps rates={unfollowed(record, now)} /> : null;
}

/** Whether this rate ends with none after it. */
export function OwnGap({ record: rate }: { record: Rate }) {
  const { record } = useRecord(ratesBeside(rate));
  const [now] = React.useState(() => Date.now());
  return record ? (
    <Gaps rates={unfollowed(record, now).filter(({ id }) => id === rate.id)} />
  ) : null;
}

/** The rates of the same class and zone, one after another. */
export function Periods({ record: rate }: { record: Rate }) {
  const { reading, viewHref } = usePage();
  const { record, error, refetch } = useRecord(ratesBeside(rate));
  if (!record)
    return error ? (
      <ReadFailure error={error} onRetry={() => void refetch()} />
    ) : (
      <SkeletonText lines={3} />
    );
  return (
    <BlockCard ruled>
      <ItemGroup separated className="px-4">
        {record.map((one) => (
          <Item key={one.id} className="flex-wrap">
            <ItemContent className="min-w-40">
              <ItemTitle>
                {one.id === rate.id ? (
                  <span dir="auto">{one.name}</span>
                ) : (
                  <Link
                    href={viewHref("rate", { id: one.id })}
                    className="focus-visible:outline-ring rounded-mark hover:underline focus-visible:outline-2 focus-visible:outline-offset-2"
                  >
                    <span dir="auto">{one.name}</span>
                  </Link>
                )}
              </ItemTitle>
              <ItemDescription>
                {[
                  one.effectivePercent !== undefined &&
                    percent(one.effectivePercent, reading.locale),
                  period(one, reading),
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </ItemDescription>
            </ItemContent>
            <ItemActions>
              <Chips chips={[standing(one, reading)]} />
            </ItemActions>
          </Item>
        ))}
      </ItemGroup>
    </BlockCard>
  );
}
