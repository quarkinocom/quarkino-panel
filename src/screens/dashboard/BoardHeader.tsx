"use client";
import { RefreshCw, SlidersHorizontal } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { RelativeTime } from "@/components/ui/relative-time";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useNow } from "@/hooks/useNow";
import { useSession } from "@/lib/api/react/SessionProvider";
import { clampRange, DASHBOARD_RANGES, type DashboardRange } from "@/lib/dashboard/types";
import { formatDate, metaLine } from "@/lib/format";

export interface BoardHeaderProps {
  title: string;
  range: DashboardRange;
  /** Absent while the board is being arranged: the window is stated, not offered. */
  onRangeChange?: (range: DashboardRange) => void;
  /** When the oldest figure on the board was resolved, or null before there is one. */
  age: string | null;
  refreshing?: boolean;
  /** Absent while arranging: a draft is not re-resolved under the operator. */
  onRefresh?: () => void;
  onArrange?: () => void;
  /** The board is between two windows, and neither control should act yet. */
  waiting?: boolean;
}

/**
 * The dashboard's title, who it is for and what day it is, and on the same row
 * the three things that act on the whole board: its window, its age with the
 * one refresh, and arranging it.
 *
 * The page's `<h1>` is here, because the controls sit beside it.
 */
export function BoardHeader({
  title,
  range,
  onRangeChange,
  age,
  refreshing = false,
  onRefresh,
  onArrange,
  waiting = false,
}: BoardHeaderProps) {
  const t = useTranslations("screens.dashboard");
  const locale = useLocale();
  const { session } = useSession();
  // No clock on the server, so the date arrives with the first client render
  // rather than as a day the server guessed.
  const now = useNow();
  const name = session?.displayName.trim();
  const line = metaLine(
    [
      name ? t("greeting", { name }) : null,
      now === null ? null : formatDate(now, { locale, weekday: "long" }),
    ],
    { locale },
  );

  return (
    <header className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
      <div className="flex min-w-0 flex-col gap-1">
        <h1 className="text-foreground text-xl font-semibold">{title}</h1>
        {line && <p className="text-theme-sm text-foreground-muted">{line}</p>}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <ToggleGroup
          type="single"
          variant="segmented"
          size="sm"
          slide
          value={`${range}`}
          // Radix sends an empty value when the chosen item is pressed again;
          // a window is always chosen, so that press changes nothing.
          onValueChange={(next) => {
            if (next && onRangeChange) onRangeChange(clampRange(Number(next)));
          }}
          disabled={!onRangeChange || waiting}
          aria-label={t("range-legend")}
          className="w-full sm:w-auto"
        >
          {DASHBOARD_RANGES.map((days) => (
            <ToggleGroupItem key={days} value={`${days}`}>
              {t("range-days", { days })}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>

        {onRefresh && (
          <Button
            variant="outline"
            size="sm"
            loading={refreshing}
            disabled={waiting}
            onClick={onRefresh}
          >
            <RefreshCw aria-hidden="true" className="size-4" />
            {age ? (
              <>
                <span className="sr-only">{t("refresh-all")} </span>
                <span>
                  {t.rich("updated", {
                    when: () => <RelativeTime value={age} className="whitespace-normal" />,
                  })}
                </span>
              </>
            ) : (
              t("refresh-all")
            )}
          </Button>
        )}

        {onArrange && (
          <Button variant="outline" size="sm" disabled={waiting} onClick={onArrange}>
            <SlidersHorizontal aria-hidden="true" className="size-4" />
            {t("arrange")}
          </Button>
        )}
      </div>
    </header>
  );
}
