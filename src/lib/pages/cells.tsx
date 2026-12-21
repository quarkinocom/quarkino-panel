"use client";
import { useLocale, useTranslations } from "next-intl";
import * as React from "react";

import { MissingValue } from "@/components/ui/missing-value";
import { RelativeTime } from "@/components/ui/relative-time";
import { StatusChip } from "@/components/ui/status-chip";
import { cn } from "@/lib/cn";
import { formatNumber, identifierProps } from "@/lib/format";

import type { CellValue, Chip } from "./binding";
import type { ColumnKind } from "./schema";

const isChip = (value: object): value is Chip => "tone" in value;

export function Chips({ chips }: { chips: readonly Chip[] }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      {chips.map((chip) => (
        <StatusChip key={chip.label} tone={chip.tone}>
          {/* A name or a version keeps its own order in the other direction. */}
          <bdi>{chip.label}</bdi>
        </StatusChip>
      ))}
    </span>
  );
}

/** One value, the way its column asks for it. */
export function Cell({ kind, value }: { kind: ColumnKind; value: CellValue }) {
  const t = useTranslations("pages");
  const locale = useLocale();

  if (value === null || value === undefined || value === "") {
    return <MissingValue reason={t("not-set")} />;
  }
  // A `toggle` nobody bound an action to is read, not switched.
  if (typeof value === "boolean") return <>{t(value ? "yes" : "no")}</>;
  if (typeof value === "object") {
    if (Array.isArray(value)) {
      return value.length === 0 ? (
        <MissingValue reason={t("not-set")} />
      ) : (
        <Chips chips={value as readonly Chip[]} />
      );
    }
    const one = value as Chip | { title: string; subtitle?: string | null };
    if (isChip(one)) return <Chips chips={[one]} />;
    return (
      <span className="flex min-w-0 flex-col">
        <span dir="auto" className="text-foreground font-medium">
          {one.title}
        </span>
        {one.subtitle && (
          <span dir="auto" className="text-theme-xs text-foreground-muted">
            {one.subtitle}
          </span>
        )}
      </span>
    );
  }
  if (typeof value === "number") {
    return <span className="tabular-nums">{formatNumber(value, { locale })}</span>;
  }
  // Already written by `reading.money`, with the currency that came with it.
  if (kind === "money") return <bdi className="tabular-nums">{value}</bdi>;
  if (kind === "date") return <RelativeTime value={value} />;
  if (kind === "code") {
    const identifier = identifierProps();
    return (
      <span dir={identifier.dir} className={cn("inline-block", identifier.className)}>
        {value}
      </span>
    );
  }
  return (
    <span dir="auto" className={cn(kind === "title" && "text-foreground font-medium")}>
      {value}
    </span>
  );
}
