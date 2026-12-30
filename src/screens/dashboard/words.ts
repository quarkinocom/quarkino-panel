"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import type { Answer } from "@/lib/api/shapes";
import type { DashboardWidget } from "@/lib/dashboard/types";
import type { Entry } from "./widgets";

type Data = Record<string, unknown>;
type Categories = Answer<"listDashboardWidgets">["categories"];

/** The server's comparison, as it writes it for every range: `vs previous 30d`. */
const PREVIOUS = /^vs previous (\d+)d$/;

/**
 * What the server still says in English inside a tile's figures: the comparison beside
 * one. Everything else about a widget comes in the reader's language, and is drawn as
 * it came.
 */
export function useWidgetWords(categories: Categories | undefined) {
  const t = useTranslations("screens.dashboard");
  return React.useMemo(() => {
    const heading = new Map(categories?.map(({ key, label }) => [key, label]));

    /** A stat's comparison in the operator's language, and whether it counts new things. */
    const delta = (data: Data | null | undefined): Data | null | undefined => {
      const label = data?.deltaLabel;
      if (!data || typeof label !== "string") return data;
      const previous = PREVIOUS.exec(label);
      if (previous) {
        return { ...data, deltaLabel: t("delta.previous", { days: Number(previous[1]) }) };
      }
      if (label === "new") return { ...data, deltaLabel: t("delta.new"), deltaIsCount: true };
      return data;
    };

    return {
      /** A tile as it is drawn. */
      tile: (widget: DashboardWidget): DashboardWidget => ({ ...widget, data: delta(widget.data) }),
      /** A catalogue entry as the picker shows it: under its category's own heading. */
      entry: (entry: Entry): Entry => ({
        ...entry,
        category: heading.get(entry.category) ?? entry.category,
      }),
    };
  }, [t, categories]);
}

export type WidgetWords = ReturnType<typeof useWidgetWords>;
