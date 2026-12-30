"use client";
import * as React from "react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { getBroadcast } from "@/lib/api/generated/quarkino-operations";
import { usePoll } from "@/lib/api/react/usePoll";
import type { Answer } from "@/lib/api/shapes";
import { BlockCard } from "@/lib/pages/block-card";
import { usePage } from "@/lib/pages/PageProvider";
import { fillPath } from "@/lib/pages/schema";

import { isCounting, reasonText, type Told } from "./broadcasts";

const standing = ({ status, counts }: Pick<Told, "status" | "counts">) =>
  [status, counts.total, counts.sent, counts.skipped, counts.failed, counts.final].join();

/**
 * How much of what is written has been dealt with. Core gives no end time, so
 * none is said; while it goes out the read is asked again, and the page is read
 * anew when its answer has moved, so every number on it stays one reading.
 */
export function DeliveryProgress({ record }: { record: Told }) {
  const { reading, tools } = usePage();
  const { words } = reading;
  const { data } = usePoll<Answer<"getBroadcast">>(
    "broadcasts/counts",
    fillPath(getBroadcast.path, { id: record.id }),
    record.id,
    { enabled: isCounting(record), settled: ({ broadcast }) => !isCounting(broadcast) },
  );
  const now = data?.broadcast ? standing(data.broadcast) : null;
  const drawn = standing(record);
  const moved = React.useEffectEvent(() => {
    if (now !== null && now !== drawn) tools.refresh();
  });
  React.useEffect(() => moved(), [now]);

  const { total, sent, skipped, failed } = record.counts;
  return (
    <BlockCard>
      <CardContent>
        {total === 0 ? (
          <p className="text-theme-sm text-foreground-muted">{words("nothing-written")}</p>
        ) : (
          <Progress
            label={words("handled")}
            value={sent + skipped + failed}
            max={total}
            readout="ratio"
            delayed={false}
          />
        )}
      </CardContent>
    </BlockCard>
  );
}

/** The people passed over, by the reason core kept; nothing once it has purged them. */
export function PassedOver({ record }: { record: Told }) {
  const { words } = usePage().reading;
  const reasons = record.skippedByReason ?? [];
  if (reasons.length === 0) return null;
  return (
    <Card>
      <CardHeader>
        <CardTitle>{words("why-passed-over")}</CardTitle>
      </CardHeader>
      <CardContent>
        <ul className="flex flex-col gap-3">
          {reasons.map(({ reason, count }) => (
            <li
              key={reason ?? ""}
              className="text-theme-sm flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1"
            >
              <bdi className="text-foreground min-w-0 wrap-anywhere">
                {reasonText(reason, words)}
              </bdi>
              <span className="text-foreground-muted tabular-nums">
                {words("people", { count })}
              </span>
            </li>
          ))}
        </ul>
        <p className="text-theme-xs text-foreground-muted mt-4">{words("reasons-purged")}</p>
      </CardContent>
    </Card>
  );
}
