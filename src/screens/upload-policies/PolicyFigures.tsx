"use client";
import { StatRow } from "@/components/ui/stat-row";
import { usePage } from "@/lib/pages/PageProvider";

import { LastRebuild } from "./LastRebuild";
import type { PolicyDetail } from "./policies";

/**
 * How many files the policy took and how its last rebuild stands. Both belong to
 * the whole instance, so an operator of one organisation is told neither.
 */
export function PolicyFigures({ record }: { record: PolicyDetail }) {
  const { words } = usePage().reading;
  return (
    <div className="flex flex-col gap-4 empty:hidden">
      {record.assetCount !== undefined && (
        <StatRow items={[{ id: "accepted", label: words("accepted"), value: record.assetCount }]} />
      )}
      <LastRebuild record={record} />
    </div>
  );
}
