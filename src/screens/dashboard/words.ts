"use client";
import * as React from "react";

import type { Answer } from "@/lib/api/shapes";
import type { DashboardWidget } from "@/lib/dashboard/types";
import type { Entry } from "./widgets";

type Data = Record<string, unknown>;
type Categories = Answer<"listDashboardWidgets">["categories"];

/** The one comparison that counts new things, where every other is a change of the same figure. */
const NEW = "engagement_widget.leads_unread.delta";

/** What the server sends of a widget, as the dashboard draws it. */
export function useWidgetWords(categories: Categories | undefined) {
  return React.useMemo(() => {
    const heading = new Map(categories?.map(({ key, label }) => [key, label]));

    /** A stat's comparison comes in the reader's language; its key says what it counts. */
    const delta = (data: Data | null | undefined): Data | null | undefined =>
      data?.deltaLabelKey === NEW ? { ...data, deltaIsCount: true } : data;

    return {
      /** A tile as it is drawn. */
      tile: (widget: DashboardWidget): DashboardWidget => ({ ...widget, data: delta(widget.data) }),
      /** A catalogue entry as the picker shows it: under its category's own heading. */
      entry: (entry: Entry): Entry => ({
        ...entry,
        category: heading.get(entry.category) ?? entry.category,
      }),
    };
  }, [categories]);
}

export type WidgetWords = ReturnType<typeof useWidgetWords>;
