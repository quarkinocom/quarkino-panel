"use client";
import * as React from "react";

import { Card } from "@/components/ui/card";
import { Heading } from "@/components/ui/heading-level";
import { listMemberships } from "@/lib/api/generated/quarkino-operations";
import type { Answer } from "@/lib/api/shapes";
import { formatNumber } from "@/lib/format";
import type { RecordSource } from "@/lib/pages/binding";
import { Note } from "@/lib/pages/PageDialogs";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import { endOfDays } from "./memberships";

/** How many hold a plan now, of all or of those whose end is near. One row is enough to ask. */
function useHolders(planId: string, days?: number): number | undefined {
  const { offered } = usePage();
  const readable = offered(listMemberships);
  const { record } = useRecord<number>(
    React.useMemo<RecordSource<number> | undefined>(
      () =>
        readable
          ? {
              operation: listMemberships,
              query: () => ({
                planId,
                status: "ACTIVE",
                pageSize: "1",
                ...(days !== undefined && { expiringBefore: endOfDays(days) }),
              }),
              pick: ({ total }: Answer<"listMemberships">) => total,
            }
          : undefined,
      [readable, planId, days],
    ),
  );
  return record;
}

/** Who may not read memberships is shown no figure of them, rather than a zero. */
export function HolderFigures({ record: { id } }: { record: { id: string } }) {
  const { offered, reading } = usePage();
  const { locale, words } = reading;
  const active = useHolders(id);
  const ending = useHolders(id, 7);
  if (!offered(listMemberships)) return null;
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      {[["holders-active", active] as const, ["holders-ending", ending] as const].map(
        ([label, value]) => (
          <Card key={label} className="gap-1 px-4 py-3">
            <Heading className="text-theme-xs text-foreground-muted font-medium">
              {words(label)}
            </Heading>
            <p className="text-foreground text-title-sm font-semibold tabular-nums">
              {value === undefined ? "…" : formatNumber(value, { locale })}
            </p>
          </Card>
        ),
      )}
    </div>
  );
}

/** Beside the form that changes a plan: whom the change reaches, and when. */
export function HoldersNote({ record }: { record: { id: string } | undefined }) {
  const { params, reading } = usePage();
  const count = useHolders(record?.id ?? params.id ?? "");
  return (
    <Note tone="warning">
      {count !== undefined && (
        <strong className="mb-1 block">{reading.words("holders-count", { count })}</strong>
      )}
      {reading.words("holders-body")}
    </Note>
  );
}
