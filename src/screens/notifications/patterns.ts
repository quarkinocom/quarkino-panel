import { localeNames, locales } from "@/i18n/config";
import type { Body, Row } from "@/lib/api/shapes";
import type { FormValues } from "@/lib/forms/types";
import type { FieldBindings, FieldChoice } from "@/lib/pages/binding";

export type Pattern = Row<"listNotificationChannelPatterns", "patterns">;
type Bound = Body<"bindNotificationChannelPattern">;

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");

/** The events are read as groups, so the dialog makes the options of them itself. */
export const patternFields = (events: readonly FieldChoice[]): FieldBindings => ({
  ev: { name: "eventKey", options: () => [...events] },
  aud: { name: "audience", values: { user: "USER", admin: "ADMIN" } },
  loc: {
    name: "locale",
    options: () => locales.map((locale) => ({ value: locale, label: localeNames[locale] })),
  },
  ref: { name: "patternRef", rules: { maxLength: 200 } },
  params: {
    name: "params",
    rules: { max: 20 },
    newRow: { param: "", variable: "" },
    columns: {
      "pattern-parameter": { name: "param", ltr: true },
      "event-variable": { name: "variable", ltr: true },
    },
  },
});

export const patternBody = (values: FormValues): Bound => ({
  eventKey: text(values.eventKey),
  audience: values.audience === "ADMIN" ? "ADMIN" : "USER",
  locale: text(values.locale),
  patternRef: text(values.patternRef),
  // Both halves or neither: half a pair feeds nothing.
  params: (Array.isArray(values.params) ? (values.params as Record<string, unknown>[]) : [])
    .map(({ param, variable }) => ({ param: text(param), variable: text(variable) }))
    .filter(({ param, variable }) => param && variable),
});
