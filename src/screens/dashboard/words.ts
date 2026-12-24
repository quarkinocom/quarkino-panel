"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import type { DashboardWidget } from "@/lib/dashboard/types";
import type { Entry } from "./widgets";

type Data = Record<string, unknown>;

/** A widget key the messages can be looked up by: `<area>.<name>`, nothing else. */
const WIDGET_KEY = /^[a-z0-9_]+\.[a-z0-9_]+$/;
const WORD = /^[a-z0-9_]+$/;
/** The server's comparison, as it writes it for every range: `vs previous 30d`. */
const PREVIOUS = /^vs previous (\d+)d$/;

type Schema = NonNullable<Entry["configSchema"]>;

/**
 * The panel's own words for what the server says in English only.
 *
 * Quarkino names its widgets, their categories and the labels inside them in
 * English, whatever the operator's language. The panel carries a word for each
 * key it knows and keeps the server's text for a key it does not, so a widget a
 * module adds still has a name.
 *
 * **For display only.** A title is translated only where it is still the
 * server's own (the catalogue's title for that key): anything else is the
 * operator's rename. And nothing this returns goes back into the draft that is
 * saved, or the save would store the translation as a rename.
 */
export function useWidgetWords(entries: readonly Entry[] | undefined) {
  const t = useTranslations("screens.dashboard");
  return React.useMemo(() => {
    const word = (path: string): string | null => (t.has(path) ? t(path) : null);
    const ofWidget = (key: string, part: "title" | "description") =>
      WIDGET_KEY.test(key) ? word(`widget.${key}.${part}`) : null;
    const category = (name: string) => (WORD.test(name) ? word(`category.${name}`) : null);
    const entryOf = (key: string) => entries?.find((entry) => entry.key === key);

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

    const schema = (value: Schema | undefined): Schema | undefined => {
      const properties = (value as { properties?: Record<string, Data> } | undefined)?.properties;
      if (!value || !properties) return value;
      const named = Object.fromEntries(
        Object.entries(properties).map(([name, field]) => {
          if (!WORD.test(name.toLowerCase())) return [name, field];
          const path = `config.${name}`;
          return [
            name,
            {
              ...field,
              title: word(`${path}.title`) ?? field.title,
              description: word(`${path}.description`) ?? field.description,
            },
          ];
        }),
      );
      return { ...value, properties: named } as Schema;
    };

    return {
      /** The name the server gives a widget, in the operator's language where the panel has one. */
      serverTitle: (key: string, title: string) => ofWidget(key, "title") ?? title,

      /**
       * A tile as it is drawn. Its title is the panel's word while it is still
       * the server's own; before the catalogue has said what that is, a tile is
       * taken to be untouched, which nearly every tile is.
       */
      tile: (widget: DashboardWidget): DashboardWidget => {
        const entry = entryOf(widget.key);
        const own = !entry || widget.title === entry.title;
        return {
          ...widget,
          title: own ? (ofWidget(widget.key, "title") ?? widget.title) : widget.title,
          data: delta(widget.data),
        };
      },

      /** A catalogue entry as the picker shows it: title, description, heading and settings. */
      entry: (entry: Entry): Entry => ({
        ...entry,
        title: ofWidget(entry.key, "title") ?? entry.title,
        description: ofWidget(entry.key, "description") ?? entry.description,
        category: category(entry.category) ?? entry.category,
        configSchema: schema(entry.configSchema),
      }),

      /** One choice of a widget's setting, by the panel's word for it where there is one. */
      option: (field: string, member: string | number): string => {
        const key = `config.${field}.option.${String(member)}`;
        return WORD.test(field.toLowerCase()) && /^[\w-]+$/.test(String(member)) && t.has(key)
          ? t(key)
          : String(member);
      },
    };
  }, [t, entries]);
}

export type WidgetWords = ReturnType<typeof useWidgetWords>;
