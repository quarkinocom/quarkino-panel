"use client";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { Heading } from "@/components/ui/heading-level";
import { Item, ItemActions, ItemContent, ItemGroup, ItemTitle } from "@/components/ui/item";
import { RelativeTime } from "@/components/ui/relative-time";
import { SkeletonText } from "@/components/ui/skeleton";
import { StatusChip } from "@/components/ui/status-chip";
import { useToast } from "@/components/ui/toast";
import { isAppError } from "@/lib/api/app-error";
import {
  applyLabelToRecord,
  listLabelsOnRecord,
  removeLabelFromRecord,
} from "@/lib/api/generated/quarkino-operations";
import type { Answer } from "@/lib/api/shapes";
import type { RecordSource } from "@/lib/pages/binding";
import { ReadFailure } from "@/lib/pages/blocks";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import { ownerOf, type LabelOnRecord, type LabelTarget } from "./records";

const ON_RECORD: RecordSource<readonly LabelOnRecord[]> = {
  operation: listLabelsOnRecord,
  params: ({ targetType = "", targetId = "" }) => ({
    ownerType: ownerOf(targetType) ?? "",
    ownerId: targetId,
  }),
  pick: ({ labels }: Answer<"listLabelsOnRecord">) => labels,
};

/**
 * The labels one record carries. A label kept for other operators is shown, so
 * nobody wonders what it is, and is not offered for taking off.
 */
export function RecordLabels({ ownerType }: { ownerType: string }) {
  const { offered, params, perform, reading, tools } = usePage();
  const { words } = reading;
  const toast = useToast();
  const [busy, setBusy] = React.useState<string>();
  const { record: labels, error, refetch } = useRecord(ON_RECORD);
  const ownerId = params.targetId ?? "";
  const headingId = React.useId();

  // Somebody who may not label this kind of record is not shown a box saying so.
  if (error?.status === 403) return null;

  const remove = async (label: LabelOnRecord) => {
    setBusy(label.key);
    try {
      await perform(removeLabelFromRecord, { params: { key: label.key, ownerType, ownerId } });
      toast({ title: words("label-removed"), variant: "success" });
    } catch (failure) {
      if (!isAppError(failure)) throw failure;
      toast({ title: failure.message, variant: "error" });
    } finally {
      setBusy(undefined);
    }
  };

  const target: LabelTarget = {
    ownerType,
    ownerId,
    carried: (labels ?? []).map(({ key }) => key),
  };

  return (
    <section className="flex flex-col gap-3" aria-labelledby={headingId}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Heading id={headingId} className="text-foreground text-base font-semibold">
          {words("labels-on-record")}
        </Heading>
        {labels && offered(applyLabelToRecord) && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => tools.open("applyLabel", target)}
          >
            {words("add-label")}
          </Button>
        )}
      </div>
      {labels === undefined ? (
        error ? (
          <ReadFailure error={error} onRetry={() => void refetch()} />
        ) : (
          <SkeletonText lines={2} />
        )
      ) : labels.length === 0 ? (
        <p className="text-theme-sm text-foreground-muted">{words("no-labels")}</p>
      ) : (
        <ItemGroup separated>
          {labels.map((label) => {
            const name = label.displayName ?? label.name;
            return (
              <Item key={label.key} className="flex-wrap">
                <ItemContent>
                  <ItemTitle>
                    <bdi>{name}</bdi>
                  </ItemTitle>
                  <div className="text-theme-xs text-foreground-muted flex flex-wrap items-center gap-2">
                    {label.assignedAt && <RelativeTime value={label.assignedAt} />}
                    {label.canApply === false && (
                      <StatusChip tone="neutral">{words("label-kept")}</StatusChip>
                    )}
                  </div>
                </ItemContent>
                {label.canApply !== false && offered(removeLabelFromRecord) && (
                  <ItemActions>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      disabled={busy !== undefined}
                      aria-label={words("remove-label", { name })}
                      onClick={() => void remove(label)}
                    >
                      {words("remove")}
                    </Button>
                  </ItemActions>
                )}
              </Item>
            );
          })}
        </ItemGroup>
      )}
    </section>
  );
}
