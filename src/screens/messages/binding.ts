import {
  listLocales,
  listMessages,
  replaceMessageOverride,
} from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body } from "@/lib/api/shapes";
import type {
  CalloutBlockBinding,
  FormBinding,
  ListBinding,
  PageBinding,
  PageParams,
} from "@/lib/pages/binding";

import { languageName } from "../entries/entries";
import { LanguagePicker } from "./LanguagePicker";
import { registerMessageField } from "./message-field";
import { MessageHistory } from "./MessageHistory";
import {
  baseText,
  isOverridden,
  stateChip,
  STATES,
  thisMessage,
  type Message,
  type Messages,
  type MessageState,
} from "./messages";

registerMessageField();

/** The operation answers for one language, which the screen puts among the page's parameters. */
const inLanguage = ({ locale }: PageParams) => ({ filters: { locale: locale! } });

const list: ListBinding<Message> = {
  kind: "list",
  operation: listMessages,
  query: inLanguage,
  rowId: ({ key }) => key,
  rowName: ({ key }) => key,
  rowParams: ({ locale, key }) => ({ locale, key }),
  Above: LanguagePicker,
  counts: [{ words: "count" }],
  // The overrides of every language, which no total of this list says.
  counted: {
    source: {
      operation: listMessages,
      query: ({ locale }) => ({ locale: locale!, pageSize: "1" }),
    },
    value: ({ summary }: Messages, { words }) => words("summary", summary),
  },
  filters: {
    unit: {
      key: "unit",
      choices: {
        operation: listLocales,
        pick: ({ locales }: Answer<"listLocales">) => locales[0]?.catalogueCoverage.units ?? [],
        choice: ({ unit }: { unit: string }) => ({ value: unit, label: unit }),
      },
    },
    state: {
      key: "state",
      options: ({ words }) =>
        STATES.map((state) => ({ value: state, label: words(`state-${state}`) })),
    },
  },
  // The board's tabs. The server keeps no views of this list.
  savedViews: {
    resource: "messages",
    presets: {
      operation: listMessages,
      query: inLanguage,
      items: STATES.filter((state) => state !== "base").map((state) => ({
        id: state,
        label: `state-${state}`,
        filters: () => ({ state }),
      })),
    },
  },
  columns: {
    eff: {
      value: ({ effective, key, state, unit }, { words }) => ({
        title: state === "orphaned" ? words("shown-nowhere") : effective,
        subtitle: unit ? `${unit} · ${key}` : key,
      }),
    },
    en: { value: ({ english }, { words }) => english ?? words("gone") },
    base: { value: baseText },
    s: { value: (message, reading) => stateChip(message, reading) },
    by: {
      value: ({ override }, { words }) =>
        override && (override.updatedBy?.displayName ?? words("unknown-person")),
    },
  },
};

const whenIt = (state: MessageState): CalloutBlockBinding<Message> => ({
  kind: "callout",
  source: thisMessage,
  when: (message) => message.state === state,
});

const message: FormBinding<Message> = {
  kind: "form",
  fields: {
    en: { name: "english" },
    base: { name: "base" },
    effective: { name: "effective" },
    message: {
      name: "message",
      rules: { maxLength: 1000 },
      control: "SYSTEM_MESSAGE",
      config: ({ words }, about) => ({
        placeholders: (about as Message | undefined)?.placeholders ?? [],
        said: {
          title: words("placeholders"),
          none: words("no-placeholders"),
          help: words("placeholders-help"),
        },
        insert: (name: string) => words("insert", { name }),
        missing: (name: string) => words("missing", { name }),
      }),
      // Its key is gone, so the server takes no sentence for it.
      locked: (about, { words }) =>
        (about as Message).state === "orphaned" ? words("orphan-held") : null,
    },
  },
  request: () => {
    throw new Error("The page never creates.");
  },
  edit: {
    source: thisMessage,
    operation: replaceMessageOverride,
    name: ({ key }) => key,
    chips: (one, reading) => [
      { label: languageName(one.locale, reading), tone: "neutral" },
      ...(one.unit ? [{ label: one.unit, tone: "neutral" as const }] : []),
      stateChip(one, reading),
    ],
    initial: ({ english, base, effective, override }) => ({
      english: english ?? "",
      base: base ?? "",
      effective,
      message: override?.message ?? effective,
    }),
    request: ({ message: text }, _, { locale, key }) => ({
      params: { locale, key },
      body: { message: String(text ?? "").trim() } satisfies Body<"replaceMessageOverride">,
    }),
  },
  blocks: {
    "the-base-changed-after-you-wrote-this": whenIt("outdated"),
    "readers-are-seeing-the-base": whenIt("invalid"),
    "this-sentence-is-said-nowhere-any-more": whenIt("orphaned"),
    history: { kind: "custom", Component: MessageHistory },
  },
};

export const binding: PageBinding = {
  recordName: ({ key }: Message) => key,
  views: { list, message },
  actions: { "use-the-system-s": { when: isOverridden } },
  dialogs: {
    remove: {
      kind: "confirm",
      name: ({ key }: Message) => key,
      request: ({ locale, key }: Message) => ({ params: { locale, key } }),
      // Its own page was about the sentence that is gone.
      after: (_answer, tools, _record, page) => {
        if (page.key) tools.go("list");
      },
    },
  },
};
