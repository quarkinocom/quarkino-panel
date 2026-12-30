"use client";
import { CardContent } from "@/components/ui/card";
import { SkeletonText } from "@/components/ui/skeleton";
import { listLabelsOnRecord } from "@/lib/api/generated/quarkino-operations";
import type { Answer } from "@/lib/api/shapes";
import type { RecordSource } from "@/lib/pages/binding";
import { BlockCard } from "@/lib/pages/block-card";
import { ReadFailure } from "@/lib/pages/blocks";
import { Chips } from "@/lib/pages/cells";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

type Label = Answer<"listLabelsOnRecord">["labels"][number];

const LABELS: RecordSource<readonly Label[]> = {
  operation: listLabelsOnRecord,
  params: ({ id = "" }) => ({ ownerType: "entries", ownerId: id }),
  pick: ({ labels }: Answer<"listLabelsOnRecord">) => labels,
};

/** The labels this entry carries. They are put on and taken off in the list. */
export function EntryLabels() {
  const { offered, reading } = usePage();
  const {
    record: labels,
    error,
    refetch,
  } = useRecord(offered(listLabelsOnRecord) ? LABELS : undefined);
  const none = <p className="text-theme-sm text-foreground-muted">{reading.words("no-labels")}</p>;
  return (
    <BlockCard>
      <CardContent>
        {labels ? (
          labels.length === 0 ? (
            none
          ) : (
            <Chips
              chips={labels.map(({ name, displayName }) => ({
                label: displayName ?? name,
                tone: "neutral",
              }))}
            />
          )
        ) : error ? (
          <ReadFailure error={error} onRetry={() => void refetch()} />
        ) : (
          <SkeletonText lines={1} />
        )}
      </CardContent>
    </BlockCard>
  );
}
