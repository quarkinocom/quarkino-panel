"use client";
import { CardContent } from "@/components/ui/card";
import { ChartCanvas } from "@/components/ui/chart-canvas";
import { formatDay } from "@/lib/format";
import { ReadFailure } from "@/lib/pages/blocks";
import { usePage, useRecord } from "@/lib/pages/PageProvider";
import { BlockCard } from "@/lib/pages/block-card";

import { CLICK_DAYS, clicksOfLink, lastDays } from "./links";

/** Clicks by day. A day nobody clicked is not in the answer, and is drawn as none. */
export function Clicks() {
  const { reading } = usePage();
  const { words, locale } = reading;
  const { record, error, refetch } = useRecord(clicksOfLink);

  if (error && !record) return <ReadFailure error={error} onRetry={() => void refetch()} />;
  const byDay = new Map(record?.series.map(({ day, count }) => [day.slice(0, 10), count]));
  const days = lastDays(CLICK_DAYS);
  return (
    <BlockCard>
      <CardContent className="flex flex-col gap-4">
        {record && (
          <p className="text-foreground font-medium">
            {words("clicks-total", {
              count: record.total,
              lifetime: record.lifetimeTotal,
            })}
          </p>
        )}
        <ChartCanvas
          kind="bar"
          title={words("clicks")}
          loading={!record}
          empty={record?.total === 0}
          categories={days.map((day) => formatDay(day, { locale, style: "short" }))}
          series={[{ name: words("clicks"), data: days.map((day) => byDay.get(day) ?? 0) }]}
        />
      </CardContent>
    </BlockCard>
  );
}
