import {
  getWalletTopUpProduct,
  listCurrencies,
  listWalletTopUpProducts,
  updateWalletTopUpProduct,
} from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body, Row } from "@/lib/api/shapes";
import { currencyName, formatDate, majorToMinorUnits, minorToMajorUnits } from "@/lib/format";
import type { FormValues } from "@/lib/forms/types";
import type {
  Chip,
  FieldBindings,
  FormBinding,
  ListBinding,
  PageBinding,
  Reading,
  RecordBinding,
} from "@/lib/pages/binding";

import { ProductHistory } from "./ProductHistory";

type Listed = Row<"listWalletTopUpProducts", "products">;
type Product = Answer<"getWalletTopUpProduct">;
type Created = Body<"createWalletTopUpProduct">;
type Changes = Body<"updateWalletTopUpProduct">;
type Currency = Row<"listCurrencies", "currencies">;
type Store = Answer<"listWalletTopUpProducts">["receiptProviders"][number];

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");
const optional = (value: unknown) => text(value) || undefined;
const amount = (value: unknown) => (typeof value === "number" ? value : null);

/** What a price is in: its own currency, and the credit's where the server says nothing. */
const priceCode = (product: { priceCurrencyCode?: string; currencyCode: string }) =>
  product.priceCurrencyCode ?? product.currencyCode;

/** A row of the list may lack any of these: then there is nothing to show, not a guess. */
const shown = (minor: number | undefined, currency: string | undefined, { money }: Reading) =>
  minor === undefined || currency === undefined ? null : money(minor, currency);

const NO_STORE = "none";
const stored = (product: Pick<Listed, "providerKey">) =>
  Boolean(product.providerKey) && product.providerKey !== NO_STORE;

/** Whether it is on and something can sell it, as the server says each way works. */
const sellable = (product: Listed | Product) =>
  (Boolean(product.soldByPayment) && Boolean(product.paymentAvailable)) ||
  (stored(product) && Boolean(product.providerAvailable));

const ways = (product: Listed, { words }: Reading): Chip[] => [
  ...(product.soldByPayment
    ? [{ label: words("payment"), tone: product.paymentAvailable ? "success" : "danger" } as Chip]
    : []),
  ...(stored(product)
    ? [{ label: words("store"), tone: product.providerAvailable ? "success" : "danger" } as Chip]
    : []),
];

const visibility = (product: Pick<Listed, "visibility">, { words }: Reading) =>
  words(product.visibility === "listed" ? "listed" : "unlisted");

const list: ListBinding<Listed> = {
  kind: "list",
  operation: listWalletTopUpProducts,
  rowId: ({ key }) => key ?? "",
  rowName: ({ key, title }) => title || key || "",
  rowParams: ({ key }): Record<string, string> => (key ? { key } : {}),
  counts: [{ words: "count-total" }],
  figures: [
    { name: "on", words: "figure-on", filter: { key: "enabled", value: "true" }, tone: "success" },
    {
      name: "off",
      words: "figure-off",
      filter: { key: "enabled", value: "false" },
      tone: "neutral",
    },
  ],
  columns: {
    name: {
      value: ({ key, title }) => ({ title: title || key || "", subtitle: title ? key : null }),
      sort: "key",
    },
    credit: {
      value: (product, reading) => shown(product.creditMinor, product.currencyCode, reading),
    },
    price: {
      value: (product, reading) =>
        shown(product.priceMinor, product.priceCurrencyCode ?? product.currencyCode, reading),
      sort: "priceMinor",
    },
    ways: { value: ways },
    vis: { value: visibility },
    on: { value: ({ enabled }) => enabled, toggle: { on: "switch-on", off: "switch-off" } },
  },
  filters: { created: { key: "created", range: true } },
};

const detail: RecordBinding<Product> = {
  kind: "record",
  source: { operation: getWalletTopUpProduct },
  title: ({ key, title }) => title || key,
  subtitle: (product, { words, locale }) =>
    words("detail-sub", {
      key: product.key,
      currency: currencyName(product.currencyCode, null, { locale }),
      date: product.createdAt ? formatDate(product.createdAt, { locale }) : "",
    }),
  chips: (product, { words }) => [
    { label: words(product.enabled ? "on" : "off"), tone: product.enabled ? "success" : "neutral" },
    ...(product.enabled && !sellable(product)
      ? [{ label: words("not-sellable"), tone: "danger" } as Chip]
      : []),
  ],
  blocks: {
    callout: {
      kind: "callout",
      when: (product: Product) => product.enabled && !sellable(product),
    },
    "history.the-amounts-after-each-change": { kind: "custom", Component: ProductHistory },
    "overview.fields": {
      kind: "fields",
      rows: {
        credit: {
          value: (product: Product, reading) =>
            reading.money(product.creditMinor, product.currencyCode),
        },
        price: {
          value: (product: Product, reading) =>
            reading.money(product.priceMinor, priceCode(product)),
        },
        "price-currency": {
          value: (product: Product, reading) => currencyName(priceCode(product), null, reading),
        },
        "sold-by-payment": { value: ({ soldByPayment }: Product) => soldByPayment },
        "payment-works-now": { value: ({ paymentAvailable }: Product) => paymentAvailable },
        store: {
          value: (product: Product, { words }) =>
            stored(product)
              ? `${product.providerKey} · ${product.providerProductId ?? ""}`
              : words("no-store"),
        },
        "store-available-now": { value: ({ providerAvailable }: Product) => providerAvailable },
        visibility: { value: visibility },
        order: { value: ({ sortOrder }: Product) => sortOrder },
      },
    },
  },
};

/** An active currency is chosen by its code, and read by its name. */
const currencies = {
  operation: listCurrencies,
  choice: (
    { code, name, isActive }: Currency,
    _page: unknown,
    _about: unknown,
    reading: Reading,
  ) => (isActive ? { value: code, label: currencyName(code, name, reading) } : null),
};

const KEY = { pattern: "^[a-z0-9][a-z0-9_.-]*$", minLength: 2, maxLength: 64 };

const shared: FieldBindings = {
  title: { name: "title", rules: { maxLength: 200 } },
  credit: { name: "creditMinor" },
  price: { name: "priceMinor" },
  pay: { name: "soldByPayment" },
  on: { name: "enabled" },
};

const create: FormBinding<Product> = {
  kind: "form",
  fields: {
    ...shared,
    key: { name: "key", rules: KEY },
    desc: { name: "description", rules: { maxLength: 2000 } },
    cur: { name: "currencyCode", choices: currencies },
    pcur: { name: "priceCurrencyCode", required: false, choices: currencies },
    prov: {
      name: "providerKey",
      required: false,
      values: { none: NO_STORE },
      choices: {
        operation: listWalletTopUpProducts,
        pick: ({ receiptProviders }: Answer<"listWalletTopUpProducts">) => receiptProviders,
        choice: ({ key, label, ready }: Store, _page, _about, { words }) => ({
          value: key,
          label: ready ? label : words("not-connected", { store: label }),
        }),
      },
    },
    // A store sells it by the store's own id, so the two are given together.
    pid: {
      name: "providerProductId",
      rules: { maxLength: 200 },
      when: ({ providerKey }) => Boolean(text(providerKey)) && providerKey !== NO_STORE,
    },
    vis: { name: "visibility", values: { listed: "listed", unlisted: "unlisted" } },
    order: { name: "sortOrder", rules: { min: 0, max: 100000 } },
  },
  initial: {
    providerKey: NO_STORE,
    visibility: "listed",
    soldByPayment: true,
    enabled: false,
    sortOrder: 0,
  },
  request: (values: FormValues) => {
    const currency = text(values.currencyCode);
    const pricedIn = text(values.priceCurrencyCode);
    const credit = amount(values.creditMinor);
    const price = amount(values.priceMinor);
    return {
      body: {
        key: text(values.key),
        creditMinor: credit === null ? 0 : majorToMinorUnits(credit, currency),
        currencyCode: currency,
        priceMinor: price === null ? 0 : majorToMinorUnits(price, pricedIn || currency),
        ...(pricedIn ? { priceCurrencyCode: pricedIn } : {}),
        ...(optional(values.title) ? { title: optional(values.title) } : {}),
        ...(optional(values.description) ? { description: optional(values.description) } : {}),
        soldByPayment: values.soldByPayment === true,
        ...(text(values.providerKey) !== NO_STORE && optional(values.providerKey)
          ? {
              providerKey: optional(values.providerKey),
              providerProductId: text(values.providerProductId),
            }
          : {}),
        visibility: values.visibility === "unlisted" ? "unlisted" : "listed",
        ...(typeof values.sortOrder === "number" ? { sortOrder: values.sortOrder } : {}),
        enabled: values.enabled === true,
      } satisfies Created,
    };
  },
  after: (created: Answer<"createWalletTopUpProduct">, tools) =>
    tools.go("detail", { key: created.key }),
};

const edit: FormBinding<Product> = {
  kind: "form",
  fields: { key: { name: "key" }, ...shared },
  request: () => {
    throw new Error("The edit page never creates.");
  },
  edit: {
    source: { operation: getWalletTopUpProduct },
    operation: updateWalletTopUpProduct,
    name: ({ key, title }) => title || key,
    initial: (product) => ({
      key: product.key,
      title: product.title,
      creditMinor: minorToMajorUnits(product.creditMinor, product.currencyCode),
      priceMinor: minorToMajorUnits(product.priceMinor, priceCode(product)),
      soldByPayment: product.soldByPayment,
      enabled: product.enabled,
    }),
    request: (values, page, product) => {
      const credit = amount(values.creditMinor);
      const price = amount(values.priceMinor);
      // Only what changed, in the smallest unit of the currency each amount is in.
      const creditMinor = credit === null ? null : majorToMinorUnits(credit, product.currencyCode);
      const priceMinor = price === null ? null : majorToMinorUnits(price, priceCode(product));
      return {
        params: { key: page.key ?? product.key },
        body: {
          ...(text(values.title) && text(values.title) !== product.title
            ? { title: text(values.title) }
            : {}),
          ...(creditMinor !== null && creditMinor !== product.creditMinor ? { creditMinor } : {}),
          ...(priceMinor !== null && priceMinor !== product.priceMinor ? { priceMinor } : {}),
          ...(typeof values.soldByPayment === "boolean" &&
          values.soldByPayment !== product.soldByPayment
            ? { soldByPayment: values.soldByPayment }
            : {}),
          ...(typeof values.enabled === "boolean" && values.enabled !== product.enabled
            ? { enabled: values.enabled }
            : {}),
        } satisfies Changes,
      };
    },
  },
};

const switchTo = (enabled: boolean) => ({
  kind: "confirm" as const,
  request: ({ key }: Pick<Product, "key">) => ({
    params: { key },
    body: { enabled } satisfies Changes,
  }),
});

export const binding: PageBinding = {
  recordName: ({ key, title }: Pick<Product, "key" | "title">) => title || key,
  views: { list, detail, form: create, edit },
  actions: {
    "switch-on": { when: ({ enabled }: Pick<Product, "enabled">) => !enabled },
    "switch-off": { when: ({ enabled }: Pick<Product, "enabled">) => enabled },
  },
  dialogs: { enable: switchTo(true), disable: switchTo(false) },
};
