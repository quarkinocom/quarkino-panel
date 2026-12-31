import {
  getBulkTranslation,
  getTranslatableFields,
  getTranslationMemorySavings,
  listTranslatableTypes,
  saveTranslations,
} from "@/lib/api/generated/quarkino-operations";
import { isAppError } from "@/lib/api/app-error";
import type { Operation } from "@/lib/api/operations";
import type { Answer, Body, Row } from "@/lib/api/shapes";
import { formatNumber } from "@/lib/format";
import type { FieldMetadata, FormValues } from "@/lib/forms/types";
import type { Chip, Reading, RecordSource, RequestParts } from "@/lib/pages/binding";

export type Coverage = Answer<"getTranslationCoverage">;
export type Gap = Coverage["missing"][number];
export type Translatable = Answer<"getTranslatableFields">;
export type Waiting = Row<"listTranslationReviews", "entries">;
export type Sheet = Answer<"getTranslationReview">;
export type MachineField = Sheet["fields"][number];
export type Term = Row<"listGlossaryTerms", "terms">;
export type Unit = Row<"listTranslationMemory", "units">;
export type Savings = Answer<"getTranslationMemorySavings">;
export type Run = Answer<"getBulkTranslation">;
export type Asked = Body<"estimateBulkTranslation">;
export type Estimate = Answer<"estimateBulkTranslation">;

export type Translatables = Answer<"listTranslatableTypes">["types"];

/** What this operator may translate on this instance, as the server lists it. */
export const allowedKinds: RecordSource<Translatables> = {
  operation: listTranslatableTypes,
  pick: ({ types }: Answer<"listTranslatableTypes">) => types,
};

export type Language = Answer<"listTranslatableTypes">["locales"][number];
/** The languages that are on, for whoever may translate something. */
export const languagesOn: RecordSource<readonly Language[]> = {
  operation: listTranslatableTypes,
  pick: ({ locales }: Answer<"listTranslatableTypes">) => locales,
};

/** The kinds there are words for, by the backend's own names. */
export const KINDS = [
  "contentType",
  "contentField",
  "taxonomy",
  "term",
  "specForm",
  "specGroup",
  "specKey",
  "form",
  "formField",
  "coupon",
  "campaign",
  "orderState",
  "shippingMethod",
  "currency",
  "walletTopUpProduct",
  "profileField",
  "setting",
] as const;
export type Kind = (typeof KINDS)[number];
export const isKind = (value: string | null): value is Kind =>
  (KINDS as readonly (string | null)[]).includes(value);

/** A kind by its name here, or as the server calls one there is no word for. */
export const kindName = (kind: string, { words }: Reading): string =>
  isKind(kind) ? words(`kind.${kind}`) : kind;

/** The fields there are words for. Another is called what the server calls it. */
const NAMED_FIELDS = [
  "name",
  "title",
  "label",
  "description",
  "helpText",
  "options",
  "itemLabels",
  "symbol",
  "unit",
  "badgeLabel",
  "ackSubject",
  "ackHeadline",
  "ackBody",
];
export const fieldName = (field: string, { words }: Reading): string =>
  NAMED_FIELDS.includes(field) ? words(`field.${field}`) : field;

/** A language's name in the reader's own, or `null` for a code that is none. */
export function knownLanguage(code: string, locale: string): string | null {
  try {
    return new Intl.DisplayNames([locale], { type: "language", fallback: "none" }).of(code) ?? null;
  } catch {
    // Not even the shape of a code.
    return null;
  }
}
export const languageName = (code: string, { locale }: Pick<Reading, "locale">): string =>
  knownLanguage(code, locale) ?? code;

export const characters = (count: number, { words }: Reading) => words("characters", { count });

/** What was saved, each currency by itself: they do not add up. */
export const savedWords = ({ avoidedByCurrency }: Savings, reading: Reading): string =>
  avoidedByCurrency
    .map(({ avoidedCostMinor, currencyCode }) => reading.money(avoidedCostMinor, currencyCode))
    .join(" · ") || reading.words("nothing-saved");

export const number = (value: number, { locale }: Pick<Reading, "locale">) =>
  formatNumber(value, { locale });

export const savings: RecordSource<Savings> = {
  operation: getTranslationMemorySavings,
  query: () => ({ days: "30" }),
};

export const thisRun: RecordSource<Run> = { operation: getBulkTranslation };
/** How many jobs are over, however they ended. */
export const over = ({ counts }: Run) => counts.total - counts.pending;
/** Where the browser keeps the id of a run: nothing lists them. */
export const LAST_RUN = "translation-run";

export const thisRecord: RecordSource<Translatable> = { operation: getTranslatableFields };

/* ---- The form of one record --------------------------------------------- */

type FieldView = Translatable["fields"][number];

const isLabels = ({ kind }: FieldView) => kind === "json-labels";
const labelsOf = (value: unknown): Record<string, string> =>
  value && typeof value === "object" && !Array.isArray(value)
    ? Object.fromEntries(
        Object.entries(value).filter((entry): entry is [string, string] =>
          entry.every((part) => typeof part === "string"),
        ),
      )
    : {};
const textOf = (value: unknown) => (typeof value === "string" ? value : "");
/** An option's own key may hold a dot, which a form reads as a step down. */
const optionKey = (index: number) => `o${index}`;
const PARAGRAPH = 80;
const PARAGRAPHS = ["description", "helpText", "ackBody"];

/** The controls of a record in one language: a box for each field, and one for each option. */
export function formOf(
  { fields }: Translatable,
  language: string,
  reading: Reading,
): FieldMetadata[] {
  const { words } = reading;
  const from = (text: string) => (text ? words("source", { text }) : words("no-source"));
  return fields.map((field): FieldMetadata => {
    const name = fieldName(field.field, reading);
    const label = words("in-language", { field: name, language: languageName(language, reading) });
    if (isLabels(field)) {
      return {
        key: field.field,
        type: "GROUP",
        label,
        help: words("labels-whole"),
        required: false,
        fields: Object.entries(labelsOf(field.source)).map(([, text], index) => ({
          key: optionKey(index),
          type: "TEXT",
          label: text,
          required: false,
        })),
      };
    }
    const source = textOf(field.source);
    const long = PARAGRAPHS.includes(field.field) || source.length > PARAGRAPH;
    return {
      key: field.field,
      type: long ? "TEXTAREA" : "TEXT",
      label,
      help: from(source),
      required: false,
    };
  });
}

/** What the record has in that language now, as `formOf`'s controls hold it. */
export const heldIn = ({ fields }: Translatable, language: string): FormValues =>
  Object.fromEntries(
    fields.map((field) => {
      const now = field.values?.[language];
      if (!isLabels(field)) return [field.field, textOf(now)];
      const labels = labelsOf(now);
      return [
        field.field,
        Object.fromEntries(
          Object.keys(labelsOf(field.source)).map((option, index) => [
            optionKey(index),
            labels[option] ?? "",
          ]),
        ),
      ];
    }),
  );

/**
 * Only the fields that are another than they were: the request says nothing of
 * the version it was made from, so an untouched one would undo a colleague's.
 */
export function changedIn(
  record: Translatable,
  language: string,
  values: FormValues,
): Body<"saveTranslations">["values"] {
  const held = heldIn(record, language);
  const changed: Record<string, string | Record<string, string>> = {};
  for (const field of record.fields) {
    const key = field.field;
    if (!isLabels(field)) {
      const next = textOf(values[key]);
      if (next !== held[key]) changed[key] = next;
      continue;
    }
    const next = labelsOf(values[key]);
    const before = labelsOf(held[key]);
    const options = Object.keys(labelsOf(field.source));
    if (options.every((_, index) => (next[optionKey(index)] ?? "") === before[optionKey(index)])) {
      continue;
    }
    // The server replaces the labels whole. One it is not told of is gone.
    changed[key] = Object.fromEntries(
      options.flatMap((option, index) => {
        const text = (next[optionKey(index)] ?? "").trim();
        return text ? [[option, text]] : [];
      }),
    );
  }
  return changed;
}

/** Sends what changed, and says a refusal on the field it is about. */
export async function writeWords(
  perform: (operation: Operation, parts?: RequestParts) => Promise<unknown>,
  record: Translatable,
  language: string,
  values: FormValues,
): Promise<void> {
  const changed = changedIn(record, language, values);
  const names = Object.keys(changed);
  if (names.length === 0) return;
  try {
    await perform(saveTranslations, {
      params: { entityType: record.entityType, id: record.id },
      body: { locale: language, values: changed } satisfies Body<"saveTranslations">,
    });
  } catch (refused) {
    // A text that is too long is refused without its name. Alone, it is that one.
    const [only] = names;
    if (names.length === 1 && isAppError(refused) && refused.fields?.value) {
      throw { ...refused, fields: { [only!]: refused.fields.value } };
    }
    throw refused;
  }
}

/* ---- A record's words, on its own page ---------------------------------- */

/** A record another page has, by the name it is called there. */
export interface Translated {
  id: string;
  name?: string;
  label?: string;
  /** The language to open on. */
  language?: string;
}
export type AskedWords = Translated & { entity: Kind; language: string };

export const calledBy = ({ name, label, id }: Translated) => name || label || id;

export const wordsOf = (entity: Kind, id: string): RecordSource<Translatable> => ({
  operation: getTranslatableFields,
  params: () => ({ entityType: entity, id }),
});

export const otherLanguages = ({ enabledLocales, defaultLocale }: Translatable) =>
  enabledLocales.filter((one) => one !== defaultLocale);

export type Standing = "done" | "partial" | "missing";

/** How much of what the record says is said in that language too. */
export function standingIn({ fields }: Translatable, language: string): Standing {
  let said = 0;
  let asked = 0;
  for (const field of fields) {
    const now = field.values?.[language];
    if (isLabels(field)) {
      const labels = labelsOf(now);
      const options = Object.keys(labelsOf(field.source));
      asked += options.length;
      said += options.filter((option) => labels[option]).length;
    } else if (textOf(field.source) || textOf(now)) {
      asked += 1;
      if (textOf(now)) said += 1;
    }
  }
  if (said === 0) return "missing";
  return said < asked ? "partial" : "done";
}

export const standingChip = (standing: Standing, { words }: Reading): Chip => ({
  label: words(standing),
  tone: standing === "done" ? "success" : "warning",
});

/** What the record is called in that language. */
export const wordIn = ({ fields }: Translatable, language: string): string =>
  textOf(fields.find((field) => !isLabels(field))?.values?.[language]);

/** Every field that has words in that language, emptied. */
export const wipedIn = (
  { fields }: Translatable,
  language: string,
): Body<"saveTranslations">["values"] =>
  Object.fromEntries(
    fields
      .filter((field) =>
        isLabels(field)
          ? Object.keys(labelsOf(field.values?.[language])).length > 0
          : textOf(field.values?.[language]) !== "",
      )
      .map((field) => [field.field, isLabels(field) ? {} : ""]),
  );

/* ---- Review ------------------------------------------------------------- */

const PROVIDERS = ["memory", "assist"];
/** Who wrote it: a service by its own name, and the backend's two by ours. */
export const providerChip = (key: string, { words }: Reading): Chip =>
  PROVIDERS.includes(key)
    ? { label: words(`provider.${key}`), tone: key === "memory" ? "success" : "neutral" }
    : { label: key, tone: "info" };

/** An editor's correction takes the mark off a field, and off these it cannot. */
const approvalOnly = ({ fieldPath }: MachineField) => /^(seo|terms)\b/.test(fieldPath);

export function fieldState(field: MachineField, { words }: Reading): Chip {
  if (field.sourceChanged) return { label: words("source-changed"), tone: "warning" };
  if (approvalOnly(field)) return { label: words("approval-only"), tone: "info" };
  return { label: words("matches"), tone: "success" };
}
