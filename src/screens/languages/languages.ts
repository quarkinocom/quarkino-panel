import { listLocales } from "@/lib/api/generated/quarkino-operations";
import type { Answer } from "@/lib/api/shapes";
import type { Reading, RecordSource } from "@/lib/pages/binding";

import { languageName } from "../entries/entries";

export type Languages = Answer<"listLocales">;
export type Language = Languages["locales"][number];

export const languages: RecordSource<Languages> = { operation: listLocales };

/** What was switched and not saved yet, by the language's code. */
export type Draft = Readonly<Record<string, boolean>>;

/** Whether it would be on after the save. The default always is. */
export const isOn = ({ code, enabled, default: isDefault }: Language, draft: Draft) =>
  isDefault || (draft[code] ?? enabled);

/** What the draft changes of the languages as they are now, which a colleague may have changed. */
export const changesIn = ({ locales }: Languages, draft: Draft): Language[] =>
  locales.filter((one) => isOn(one, draft) !== one.enabled);

/**
 * The whole set, as the save takes it. The order is the panel's order of tabs,
 * so it is kept, and what is switched on goes last.
 */
export function enabledAfter({ enabled, locales }: Languages, draft: Draft): string[] {
  const on = new Set(locales.filter((one) => isOn(one, draft)).map(({ code }) => code));
  return [
    ...enabled.filter((code) => on.has(code)),
    ...[...on].filter((c) => !enabled.includes(c)),
  ];
}

/** Its name to the reader, with its code. */
export const withCode = (code: string, reading: Reading) =>
  `${languageName(code, reading)} (${code})`;

export const missingIn = ({ catalogueCoverage: { keys, translated } }: Language) =>
  Math.max(keys - translated, 0);

/** The kernel, the operator's own folder, or the module that brings it. */
export const sourceOf = ({ source }: Language, { words }: Reading): string =>
  source === "kernel" || source === "directory"
    ? words(`source-${source}`)
    : words("source-module", { module: source });
