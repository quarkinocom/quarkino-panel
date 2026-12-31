import {
  getPaymentMethod,
  listPaymentMethods,
  updatePaymentMethod,
} from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body } from "@/lib/api/shapes";
import { formatDate, formatList } from "@/lib/format";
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

import { fixedTabs } from "../saved-views";
import {
  GATEWAY,
  gatewayRequest,
  providerName,
  providerOf,
  type Method,
  type Provider,
} from "./gateway";
import { gatewayConfig, type ProvidersRead } from "./gateway-field";
import { CredentialsDialog, GatewaySetup, GatewaySummary } from "./lazy";

type Changes = Body<"updatePaymentMethod">;
type Created = Body<"createPaymentMethod">;

const live = (method: Method) => !method.deletedAt;
const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");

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
  ...(method.configured ? [] : [{ label: words("incomplete"), tone: "danger" as const }]),
  method.isOffline
    ? { label: words("offline-takes-receipt"), tone: "warning" }
    : { label: words("online"), tone: "info" },
  ...(method.deletedAt ? [{ label: words("trashed"), tone: "danger" as const }] : []),
];

/** On, and still not offered: something its provider needs was never filled in. */
const unoffered = (method: Method) => live(method) && method.enabled && !method.configured;

const listFor = ({ providers }: ProvidersRead): ListBinding<Method> => ({
  kind: "list",
  operation: listPaymentMethods,
  savedViews: fixedTabs("payment_methods", listPaymentMethods, {
    online: { offline: "false" },
    offline: { offline: "true" },
    "in-trash": { trashed: "true" },
  }),
  rowId: (method) => method.id,
  rowName: (method) => method.title,
  rowParams: ({ id }) => ({ id }),
  counts: [{ words: "count-total" }, { words: "count-trash", filters: { trashed: "true" } }],
  filters: {
    kind: {
      key: "offline",
      options: ({ words }) => [
        { value: "false", label: words("online") },
        { value: "true", label: words("offline") },
      ],
    },
    created: { key: "created", range: true },
    trash: {
      key: "trashed",
      options: ({ words }) => [{ value: "true", label: words("show-trash") }],
    },
  },
  columns: {
    t: { value: (method) => ({ title: method.title, subtitle: method.key }) },
    p: {
      value: ({ providerKey }) => ({
        title: providerName(providers, providerKey),
        subtitle: providerKey,
      }),
    },
    cf: {
      value: ({ configured }, { words }) =>
        configured
          ? { label: words("complete"), tone: "success" }
          : { label: words("incomplete"), tone: "danger" },
    },
    k: { value: kind },
    c: { value: currencies },
    n: { value: (method) => method.transactionCount },
    e: { value: (method) => method.enabled },
  },
});

const detailFor = ({ providers }: ProvidersRead): RecordBinding<Method> => ({
  kind: "record",
  source: {
    operation: getPaymentMethod,
    pick: (answer: Answer<"getPaymentMethod">) => answer.method,
  },
  title: (method) => method.title,
  subtitle: (method, { words }) =>
    words("detail-sub", {
      key: method.key,
      provider: providerName(providers, method.providerKey),
      order: method.sortOrder ?? 0,
    }),
  chips: states,
  blocks: {
    callout: { kind: "callout", when: unoffered },
    "overview.list": { kind: "custom", Component: GatewaySetup },
    "overview.no-refund-through-the-gateway": {
      kind: "callout",
      when: (method: Method) => providerOf(providers, method.providerKey)?.supportsRefund === false,
    },
    "credentials.callout": { kind: "callout" },
    "overview.method": {
      kind: "fields",
      rows: {
        key: { value: (method: Method) => method.key },
        title: { value: (method: Method) => method.title },
        "display-title": { value: (method: Method) => method.displayTitle },
        provider: {
          value: ({ providerKey: key }: Method, { words }: Reading) => {
            const name = providerName(providers, key);
            return name === key ? key : words("provider-with-key", { name, key });
          },
        },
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
        "this-method-s-payments": { value: (method: Method) => method.transactionCount },
      },
    },
    "overview.one-language-for-all": { kind: "callout" },
    "credentials.plain-settings": { kind: "custom", Component: GatewaySummary },
  },
});

const fieldsFor = (read: ProvidersRead): FieldBindings => ({
  provider: {
    name: "providerKey",
    rules: { maxLength: 64 },
    choices: {
      operation: listPaymentMethods,
      // The providers this instance knows come in the answer beside the methods.
      pick: (answer: Answer<"listPaymentMethods">) => answer.providers ?? [],
      // In the operator's language, as the server words it.
      choice: (provider: Provider) =>
        provider.key
          ? {
              value: provider.key,
              label: provider.localizedLabel || provider.key,
            }
          : null,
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
  // The credentials and settings the chosen provider declares, each its own control.
  settings: {
    name: "gateway",
    control: GATEWAY,
    follows: true,
    errors: ["settings", "credentials"],
    config: (reading, about: Method | undefined, values) =>
      gatewayConfig(read, reading, about, values) as unknown as Readonly<Record<string, unknown>>,
  },
});

/** What the form holds that both writes send. The logo is never in it: a save leaves it as it is. */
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

const formFor = (read: ProvidersRead): FormBinding<Method> => ({
  kind: "form",
  fields: fieldsFor(read),
  initial: { enabled: true },
  request: (values) => ({
    body: {
      ...shared(values),
      key: text(values.key),
      ...(text(values.displayTitle) ? { displayTitle: text(values.displayTitle) } : {}),
      ...(text(values.description) ? { description: text(values.description) } : {}),
      ...gatewayRequest(providerOf(read.providers, text(values.providerKey)), values),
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
      // A credential is never read back: its box opens empty, which keeps it.
      gateway: { settings: method.settings ?? {}, credentials: {} },
    }),
    request: (values, params, method) => ({
      params: { id: params.id ?? method.id },
      body: {
        ...shared(values),
        // A key that did not change is not sent: it would be a clash with itself.
        ...(text(values.key) && text(values.key) !== method.key ? { key: text(values.key) } : {}),
        displayTitle: text(values.displayTitle) || null,
        description: text(values.description) || null,
        ...gatewayRequest(
          providerOf(read.providers, text(values.providerKey) || method.providerKey),
          values,
          method,
        ),
      } satisfies Changes,
    }),
    title: "edit-title",
    submit: "edit-submit",
    toast: "edit-toast",
  },
});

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

/** The page, over the providers the server has answered so far. */
export const bindingFor = (read: ProvidersRead): PageBinding => ({
  recordName: (method: Method) => method.title,
  views: { list: listFor(read), detail: detailFor(read), form: formFor(read) },
  actions: {
    "complete-it": { when: (method: Method) => live(method) && !method.configured },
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
});

/** The page before any provider is read: the shape every screen's check reads. */
export const binding: PageBinding = bindingFor({ loading: false, failed: false });
