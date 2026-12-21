"use client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { FactList } from "@/components/ui/fact-list";
import { SkeletonText } from "@/components/ui/skeleton";
import { StatusChip } from "@/components/ui/status-chip";
import { ReadFailure } from "@/lib/pages/blocks";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import { specs } from "./entries";
import { activeGroups, specValue } from "./specs";

/** The entry's values in its spec form, group by group. */
export function SpecSheet() {
  const { reading } = usePage();
  const { words } = reading;
  const { record, error, refetch } = useRecord(specs);

  if (!record) {
    return error ? (
      <ReadFailure error={error} onRetry={() => void refetch()} />
    ) : (
      <SkeletonText lines={4} />
    );
  }
  if (!record.form) return <EmptyState title={words("no-spec-form")} action={null} />;
  return (
    <div className="flex flex-col gap-4">
      <p className="text-theme-sm text-foreground-muted">
        {words("spec-form", { name: record.form.name })}
      </p>
      {activeGroups(record).map((group) => {
        const off = record.disabledGroupIds.includes(group.id);
        const keys = group.keys.filter(({ id }) => !record.disabledKeyIds.includes(id));
        return (
          <Card key={group.id}>
            <CardHeader>
              <CardTitle>
                <span dir="auto">{group.name}</span>
              </CardTitle>
              {off && <StatusChip tone="neutral">{words("turned-off")}</StatusChip>}
            </CardHeader>
            {!off && (
              <CardContent>
                <FactList
                  items={keys.map((key) => ({
                    id: key.id,
                    label: key.label,
                    value: specValue(key, record.values[key.id], reading),
                    missingReason: words("empty"),
                  }))}
                />
              </CardContent>
            )}
          </Card>
        );
      })}
    </div>
  );
}
