"use client";
import { CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { SkeletonText } from "@/components/ui/skeleton";
import { runReport } from "@/lib/api/generated/quarkino-operations";
import type { Operation } from "@/lib/api/operations";
import { BlockCard } from "@/lib/pages/block-card";
import { ReadFailure } from "@/lib/pages/blocks";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import { campaignsIn, campaignsOf, type ShortLink } from "./links";

/** The report asks for a right of its own, which its operation does not name. */
const REPORT = {
  ...runReport,
  access: { kind: "permission", permission: "links.report" },
} as const satisfies Operation;

/** Where the clicks came from. Left out for whoever may not read the report. */
export function Campaigns({ record: link }: { record: ShortLink }) {
  const { offered, reading } = usePage();
  const { words } = reading;
  const allowed = offered(REPORT);
  const { record, error, refetch } = useRecord(allowed ? campaignsOf(link.key) : undefined);
  if (!allowed || error?.status === 403) return null;

  const body = () => {
    if (error) return <ReadFailure error={error} onRetry={() => void refetch()} />;
    if (!record) return <SkeletonText lines={3} />;
    const campaigns = campaignsIn(record, reading);
    const all = campaigns.reduce((sum, { clicks }) => sum + clicks, 0);
    if (all === 0)
      return <p className="text-theme-sm text-foreground-muted">{words("no-clicks-yet")}</p>;
    return campaigns.map(({ name, clicks }) => (
      <Progress key={name} label={name} value={clicks} max={all} readout="ratio" />
    ));
  };
  return (
    <BlockCard>
      <CardContent className="flex flex-col gap-4">{body()}</CardContent>
    </BlockCard>
  );
}
