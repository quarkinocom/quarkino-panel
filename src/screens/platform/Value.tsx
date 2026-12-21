"use client";
import * as React from "react";

import { MissingValue } from "@/components/ui/missing-value";
import { StatusChip } from "@/components/ui/status-chip";
import { usePage } from "@/lib/pages/PageProvider";

/** A field's value before or after a change, or why there is none to read. */
export function Value({
  value,
  recorded,
  truncated,
}: {
  value: string | null;
  recorded: boolean;
  truncated: boolean;
}) {
  const { words } = usePage().reading;
  if (!recorded) return <MissingValue reason={words("withheld")} />;
  if (value === null || value === "") return <MissingValue reason={words("empty-value")} />;
  return (
    <span className="flex flex-wrap items-center gap-2">
      <span dir="auto" className="wrap-anywhere">
        {value}
      </span>
      {truncated && <StatusChip tone="neutral">{words("cut")}</StatusChip>}
    </span>
  );
}
