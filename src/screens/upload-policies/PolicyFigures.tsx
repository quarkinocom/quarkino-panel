"use client";
import { Alert } from "@/components/ui/alert";
import { StatRow } from "@/components/ui/stat-row";
import { regenerateUploadPolicyRenditions } from "@/lib/api/generated/quarkino-operations";
import { usePage } from "@/lib/pages/PageProvider";

import { LastRebuild } from "./LastRebuild";
import type { PolicyDetail } from "./policies";
import { justResized } from "./resized";

/**
 * How many files the policy took and how its last rebuild stands. Both belong to
 * the whole instance, so an operator of one organisation is told neither.
 */
export function PolicyFigures({ record }: { record: PolicyDetail }) {
  const { offered, reading, tools } = usePage();
  const { words } = reading;
  return (
    <div className="flex flex-col gap-4 empty:hidden">
      {justResized(record) && offered(regenerateUploadPolicyRenditions) && (
        <Alert
          variant="info"
          title={words("resized-title")}
          message={words("resized")}
          action={{
            label: words("resized-rebuild"),
            onSelect: () =>
              tools.open("regenerate", record, record.displayTitle || record.name || record.key),
          }}
        />
      )}
      {record.assetCount !== undefined && (
        <StatRow items={[{ id: "accepted", label: words("accepted"), value: record.assetCount }]} />
      )}
      <LastRebuild record={record} />
    </div>
  );
}
