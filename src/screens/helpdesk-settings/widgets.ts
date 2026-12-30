import type { Answer, Body, Row } from "@/lib/api/shapes";
import type { FormValues } from "@/lib/forms/types";
import { toTranslations, type TranslationValues } from "@/lib/forms/translations";

export type Widget = Row<"listHelpdeskWidgets", "widgets">;
export type Opened = Answer<"getHelpdeskWidget">["widget"];
export type Config = Widget["config"];
type Question = NonNullable<NonNullable<Config["preChat"]>["fields"]>[number];
type Texts = NonNullable<Config["texts"]>[string];

/** The widget's texts, by the design's own name for each. */
export const TEXTS = {
  t: "title",
  g: "greeting",
  og: "offlineGreeting",
  qt: "queueText",
  ip: "inputPlaceholder",
  pn: "privacyNotice",
} as const satisfies Record<string, keyof Texts>;
export const TEXT_LENGTHS: Readonly<Record<keyof typeof TEXTS, number>> = {
  t: 80,
  g: 500,
  og: 500,
  qt: 300,
  ip: 120,
  pn: 1000,
};

/** What it offers, by the design's own name for each. */
export const FEATURES = {
  attachments: "attachments",
  rating: "rating",
  transcript: "transcript",
  typing: "typingIndicator",
  read: "readReceipts",
  names: "showAgentNames",
  pos2: "showQueuePosition",
} as const satisfies Record<string, keyof NonNullable<Config["features"]>>;

/** One question before a chat, as a row of the form. */
export interface QuestionRow extends Record<string, unknown> {
  /** Its place among those stored, for what the row does not show. */
  key?: string;
  question: string;
  type: Question["type"];
  required: string;
  choices: string;
}

const text = (value: unknown): string => (typeof value === "string" ? value.trim() : "");
const inLanguage = (label: Record<string, string> | undefined, locale: string) =>
  label?.[locale] ?? Object.values(label ?? {})[0] ?? "";

export const questionRows = (config: Config, locale: string): QuestionRow[] =>
  (config.preChat?.fields ?? []).map(({ key, type, required, label, options }) => ({
    key,
    question: inLanguage(label, locale),
    type,
    required: String(required ?? false),
    choices: (options ?? []).map((one) => inLanguage(one.label, locale)).join(", "),
  }));

/** A label written in the reader's language, beside what the others already say. */
const relabelled = (
  before: Record<string, string> | undefined,
  said: string,
  locale: string,
): Record<string, string> | undefined =>
  said === inLanguage(before, locale) ? before : said ? { ...before, [locale]: said } : undefined;

/** A name nothing else in the list has: `text`, `text_2`. */
function unused(base: string, taken: Set<string>): string {
  let name = base;
  for (let at = 2; taken.has(name); at += 1) name = `${base}_${at}`;
  taken.add(name);
  return name;
}

/**
 * The questions as they are sent. A row shows one language; the others, the key its
 * answers are stored under and a choice's value stay as they were.
 */
export function questionsOf(rows: unknown, before: Config, locale: string): Question[] {
  const stored = new Map((before.preChat?.fields ?? []).map((one) => [one.key, one]));
  const list = (Array.isArray(rows) ? rows : []) as Partial<QuestionRow>[];
  const taken = new Set(list.flatMap(({ key }) => (key ? [key] : [])));
  return list
    .filter(({ type }) => type)
    .map((row) => {
      const was = row.key ? stored.get(row.key) : undefined;
      const type = row.type!;
      const label = relabelled(was?.label, text(row.question), locale);
      const values = new Set<string>();
      const options = text(row.choices)
        .split(/[,،]/)
        .map((one) => one.trim())
        .filter(Boolean)
        .map((said) => {
          const held = was?.options?.find((one) => inLanguage(one.label, locale) === said);
          if (held) values.add(held.value);
          return { said, held };
        });
      return {
        key: row.key ?? unused(type, taken),
        type,
        required:
          row.required === "offline_only" ? ("offline_only" as const) : row.required === "true",
        ...(label && { label }),
        ...(type === "select" && {
          options: options.map(
            ({ said, held }) =>
              held ?? { value: unused("option", values), label: { [locale]: said } },
          ),
        }),
      };
    });
}

/** One text in every language it is written in. */
export const textIn = (config: Config, name: keyof Texts): TranslationValues =>
  Object.fromEntries(
    Object.entries(config.texts ?? {}).flatMap(([locale, texts]) =>
      texts[name] ? [[locale, texts[name]]] : [],
    ),
  );

/** The texts by language, as the server keeps them, from the form's by text. */
function textsOf(values: FormValues): NonNullable<Config["texts"]> {
  const out: Record<string, Texts> = {};
  for (const name of Object.values(TEXTS))
    for (const [locale, said] of Object.entries(toTranslations(values[name])))
      if (said.trim()) out[locale] = { ...out[locale], [name]: said.trim() };
  return out;
}

/** What a widget with none of its own is drawn with, which is where a new form starts. */
export const LOOK = {
  primaryColor: "",
  textColor: "",
  position: "bottom-right",
  launcherIcon: "chat",
} as const;

export const sitesOf = (rows: unknown): string[] =>
  (Array.isArray(rows) ? rows : []).flatMap((row: { origin?: unknown }) => text(row.origin) || []);

/** The whole of a widget as the form has it: the server replaces `config`, and never merges. */
export function writtenWidget(values: FormValues, before: Config, locale: string) {
  const figure = (value: unknown) => (typeof value === "number" ? value : undefined);
  const appearance = {
    ...before.appearance,
    primaryColor: text(values.primaryColor) || undefined,
    textColor: text(values.textColor) || undefined,
    position: values.position as NonNullable<Config["appearance"]>["position"],
    launcherIcon: values.launcherIcon as NonNullable<Config["appearance"]>["launcherIcon"],
    offsetX: figure(values.offsetX),
    offsetY: figure(values.offsetY),
  };
  const fields = questionsOf(values.preChat, before, locale);
  return {
    name: text(values.name),
    departmentIds: (Array.isArray(values.departmentIds) ? values.departmentIds : []) as string[],
    allowedOrigins: sitesOf(values.allowedOrigins),
    identityMode: values.identityMode as Widget["identityMode"],
    offlineMode: values.offlineMode as Widget["offlineMode"],
    config: {
      appearance,
      texts: textsOf(values),
      preChat: { enabled: fields.length > 0, fields },
      features: {
        ...before.features,
        ...Object.fromEntries(
          Object.values(FEATURES).map((feature) => [feature, values[feature] === true]),
        ),
      },
    },
  } satisfies Body<"createHelpdeskWidget">;
}

export function widgetValues(widget: Opened, locale: string): FormValues {
  const { appearance, features } = widget.config;
  return {
    name: widget.name,
    departmentIds: [...widget.departmentIds],
    allowedOrigins: widget.allowedOrigins.map((origin) => ({ origin })),
    identityMode: widget.identityMode,
    offlineMode: widget.offlineMode,
    preChat: questionRows(widget.config, locale),
    ...LOOK,
    ...appearance,
    offsetX: appearance?.offsetX ?? null,
    offsetY: appearance?.offsetY ?? null,
    ...Object.fromEntries(Object.values(TEXTS).map((name) => [name, textIn(widget.config, name)])),
    ...Object.fromEntries(
      // What was never set is on: the widget's own default.
      Object.values(FEATURES).map((name) => [name, features?.[name] ?? true]),
    ),
  };
}
