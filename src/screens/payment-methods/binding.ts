import {
  getPaymentMethod,
  listPaymentMethods,
  updatePaymentMethod,
} from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body, Row } from "@/lib/api/shapes";
import { formatDate, formatList } from "@/lib/format";
import { fromPairs, toPairs } from "@/lib/forms/key-value";
import type { FormValues } from "@/lib/forms/types";
import type {
  Chip,
  ConfirmDialogBinding,
  FieldBindings,
  FormBinding,
  ListBinding,
  PageBinding,
  Reading,
  RecordBinding,
} from "@/lib/pages/binding";

import { CredentialsDialog } from "./CredentialsDialog";

type Method = Row<"listPaymentMethods", "methods">;
type Changes = Body<"updatePaymentMethod">;
type Created = Body<"createPaymentMethod">;

const live = (method: Method) => !method.deletedAt;
const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");
type Provider = NonNullable<Answer<"listPaymentMethods">["providers"]>[number];

/** The codes the operator typed, in capitals, once each. */
const codes = (value: unknown): string[] =>
  Array.isArray(value)
    ? [
        ...new Set(
          value.flatMap((code) =>
            typeof code === "string" && code.trim() ? [code.trim().toUpperCase()] : [],
          ),
        ),
      ]
    : [];

const kind = (method: Method, { words }: Reading): Chip =>
  method.isOffline
    ? { label: words("offline-receipt"), tone: "warning" }
    : { label: words("online"), tone: "info" };

const currencies = (method: Method, { words }: Reading): Chip[] =>
  method.currencyCodes?.length
    ? method.currencyCodes.map((code) => ({
        label: code,
        tone: /^[A-Z]{3}$/.test(code) ? ("neutral" as const) : ("danger" as const),
      }))
    : [{ label: words("all-currencies"), tone: "neutral" }];

const states = (method: Method, { words }: Reading): Chip[] => [
  method.enabled
    ? { label: words("on"), tone: "success" }
    : { label: words("off"), tone: "neutral" },
  method.isOffline
    ? { label: words("offline-takes-receipt"), tone: "warning" }
    : { label: words("online"), tone: "info" },
  ...(method.deletedAt ? [{ label: words("trashed"), tone: "danger" as const }] : []),
];

const list: ListBinding<Method> = {
  kind: "list",
  operation: listPaymentMethods,
  rowId: (method) => method.id,
  rowName: (method) => method.title,
  rowParams: ({ id }) => ({ id }),
  filters: {
    kind: {
      key: "offline",
      options: ({ words }) => [
        { value: "false", label: words("online") },
        { value: "true", label: words("offline") },
      ],
    },
    trash: {
      key: "trashed",
      options: ({ words }) => [{ value: "true", label: words("show-trash") }],
    },
  },
  columns: {
    t: { value: (method) => ({ title: method.title, subtitle: method.key }) },
    p: { value: (method) => method.providerKey },
    k: { value: kind },
    c: { value: currencies },
    n: { value: (method) => method.transactionCount },
    e: { value: (method) => method.enabled },
  },
};

const detail: RecordBinding<Method> = {
  kind: "record",
  source: {
    operation: getPaymentMethod,
    pick: (answer: Answer<"getPaymentMethod">) => answer.method,
  },
  title: (method) => method.title,
  subtitle: (method, { words }) =>
    words("detail-sub", {
      key: method.key,
      provider: method.providerKey,
      order: method.sortOrder ?? 0,
    }),
  chips: states,
  blocks: {
    "overview.method": {
      kind: "fields",
      rows: {
        key: { value: (method: Method) => method.key },
        title: { value: (method: Method) => method.title },
        "display-title": { value: (method: Method) => method.displayTitle },
        provider: { value: (method: Method) => method.providerKey },
        offline: { value: (method: Method) => Boolean(method.isOffline) },
        currencies: {
          value: (method: Method, { locale }: Reading) =>
            method.currencyCodes?.length ? formatList(method.currencyCodes, { locale }) : null,
        },
        order: { value: (method: Method) => method.sortOrder },
        created: {
          value: (method: Method, { locale }: Reading) =>
            method.createdAt ? formatDate(method.createdAt, { locale }) : null,
        },
      },
    },
    "overview.what-a-payer-reads": {
      kind: "callout",
      when: (method: Method) => Boolean(method.description),
      values: (method: Method) => ({ text: method.description ?? "" }),
    },
    "overview.stats": {
      kind: "stats",
      items: {
        "this-provider-s-payments": { value: (method: Method) => method.transactionCount },
      },
    },
    "overview.one-language-for-all": { kind: "callout" },
    "credentials.plain-settings": {
      kind: "fields",
      rows: {
        sandbox: {
          value: (method: Method, { locale, words }: Reading) =>
            method.credentialFields?.length
              ? formatList(method.credentialFields, { locale })
              : words("none-stored"),
        },
      },
    },
  },
};

const fields: FieldBindings = {
  provider: {
    name: "providerKey",
    rules: { maxLength: 64 },
    choices: {
      operation: listPaymentMethods,
      // The providers this instance knows come in the answer beside the methods.
      pick: (answer: Answer<"listPaymentMethods">) => answer.providers ?? [],
      choice: (provider: Provider) =>
        provider.key ? { value: provider.key, label: provider.label || provider.key } : null,
    },
  },
  offline: { name: "isOffline" },
  key: { name: "key", rules: { maxLength: 64 } },
  title: { name: "title", rules: { maxLength: 200 } },
  display: { name: "displayTitle", rules: { maxLength: 200 } },
  desc: { name: "description", rules: { maxLength: 2000 } },
  order: { name: "sortOrder" },
  on: { name: "enabled" },
  cur: { name: "currencyCodes" },
  settings: { name: "settings" },
};

/** What the form holds that both writes send. The logo and the credentials are never in it: a save leaves them as they are. */
function shared(values: FormValues) {
  return {
    currencyCodes: codes(values.currencyCodes),
    title: text(values.title),
    providerKey: text(values.providerKey),
    isOffline: Boolean(values.isOffline),
    enabled: Boolean(values.enabled),
    ...(typeof values.sortOrder === "number" ? { sortOrder: values.sortOrder } : {}),
  };
}

/** Whether the pairs in the form say something other than the settings that were read. */
function changed(pairs: unknown, stored: unknown): boolean {
  return JSON.stringify(fromPairs(toPairs(pairs))) !== JSON.stringify(fromPairs(toPairs(stored)));
}

const create: FormBinding<Method> = {
  kind: "form",
  fields,
  initial: { enabled: true },
  request: (values) => ({
    body: {
      ...shared(values),
      key: text(values.key),
      ...(text(values.displayTitle) ? { displayTitle: text(values.displayTitle) } : {}),
      ...(text(values.description) ? { description: text(values.description) } : {}),
      ...(Object.keys(fromPairs(toPairs(values.settings))).length > 0
        ? { settings: fromPairs(toPairs(values.settings)) }
        : {}),
    } satisfies Created,
  }),
  after: (created: Answer<"createPaymentMethod">, tools) =>
    tools.go("detail", { id: created.method.id }),
  edit: {
    source: {
      operation: getPaymentMethod,
      pick: (answer: Answer<"getPaymentMethod">) => answer.method,
    },
    operation: updatePaymentMethod,
    name: (method) => method.title,
    initial: (method) => ({
      providerKey: method.providerKey,
      isOffline: Boolean(method.isOffline),
      key: method.key,
      title: method.title,
      displayTitle: method.displayTitle,
      description: method.description,
      sortOrder: method.sortOrder,
      enabled: method.enabled,
      currencyCodes: method.currencyCodes ?? [],
      settings: toPairs(method.settings),
    }),
    request: (values, params, method) => ({
      params: { id: params.id ?? method.id },
      body: {
        ...shared(values),
        // A key that did not change is not sent: it would be a clash with itself.
        ...(text(values.key) && text(values.key) !== method.key ? { key: text(values.key) } : {}),
        displayTitle: text(values.displayTitle) || null,
        description: text(values.description) || null,
        // Sent only when changed: the contract's settings are an open object, and
        // pairs of text would turn a value that is not text into text.
        ...(changed(values.settings, method.settings)
          ? { settings: fromPairs(toPairs(values.settings)) }
          : {}),
      } satisfies Changes,
    }),
    title: "edit-title",
    submit: "edit-submit",
    toast: "edit-toast",
  },
};

const only = (request: ConfirmDialogBinding<Method>["request"]): ConfirmDialogBinding<Method> => ({
  kind: "confirm",
  request,
});

const trash: ConfirmDialogBinding<Method> = {
  ...only(({ id }) => ({ params: { id } })),
  after: (_answer, tools, method, page) => {
    // On its own page there is nothing left to read.
    if (page.id === method.id) tools.go("list");
  },
};

export const binding: PageBinding = {
  recordName: (method: Method) => method.title,
  views: { list, detail, form: create },
  actions: {
    edit: { when: live },
    "switch-off": { when: (method: Method) => live(method) && method.enabled },
    "move-to-trash": { when: live },
    "restore-in-trash": { when: (method: Method) => !live(method) },
    "replace-credentials": { when: live },
  },
  dialogs: {
    disable: only(({ id }) => ({ params: { id }, body: { enabled: false } satisfies Changes })),
    trash,
    restore: only(({ id }) => ({ params: { id } })),
    credentials: { kind: "custom", Component: CredentialsDialog },
  },
};
