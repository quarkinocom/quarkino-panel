import {
  listCampaigns,
  listContentTypes,
  listCurrencies,
  listEntries,
  listPriceLists,
  listTerms,
  updateCampaign,
} from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body, Row } from "@/lib/api/shapes";
import { currencyName } from "@/lib/format";
import type { FormValues } from "@/lib/forms/types";
import type {
  ConfirmDialogBinding,
  FieldBindings,
  FormBinding,
  ListBinding,
  PageBinding,
} from "@/lib/pages/binding";

import {
  campaignAt,
  changes,
  discountText,
  formValues,
  isOn,
  kindOptions,
  savedTargets,
  scopeOptions,
  scopeText,
  statusChip,
  windowText,
  type Campaign,
} from "./campaigns";
import { CampaignHistory } from "./CampaignHistory";
import { DeleteCampaignDialog } from "./DeleteCampaignDialog";

type Currency = Row<"listCurrencies", "currencies">;
type ContentType = Row<"listContentTypes", "contentTypes">;
type Entry = Row<"listEntries", "entries">;
type Term = Row<"listTerms", "terms">;
type PriceList = Row<"listPriceLists", "priceLists">;

/** Shown, checked and sent only while the scope is this one. */
const whileScope = (scope: string) => (values: FormValues) => values.scope === scope;

const list: ListBinding<Campaign> = {
  kind: "list",
  operation: listCampaigns,
  rowId: ({ id }) => id,
  rowName: ({ name }) => name,
  rowParams: ({ id }) => ({ id }),
  counts: [{ words: "count-total" }],
  figures: [
    {
      name: "running",
      words: "figure-running",
      filter: { key: "state", value: "running" },
      tone: "success",
    },
    {
      name: "scheduled",
      words: "figure-scheduled",
      filter: { key: "state", value: "scheduled" },
      tone: "info",
    },
    {
      name: "ended",
      words: "figure-ended",
      filter: { key: "state", value: "ended" },
      tone: "neutral",
    },
    { name: "off", words: "figure-off", filter: { key: "state", value: "off" }, tone: "neutral" },
  ],
  filters: {
    state: {
      key: "state",
      options: ({ words }) =>
        ["running", "scheduled", "ended", "off"].map((value) => ({ value, label: words(value) })),
    },
    created: { key: "created", range: true },
  },
  columns: {
    name: { value: ({ name, key }) => ({ title: name, subtitle: key }) },
    off: { value: discountText },
    scope: { value: scopeText },
    when: { value: (campaign, reading) => ({ title: windowText(campaign, reading) }) },
    prio: { value: ({ priority }) => priority, sort: "priority" },
    stack: { value: ({ stackable }) => Boolean(stackable) },
    status: { value: (campaign, reading) => statusChip(campaign, reading) },
    on: { value: isOn, toggle: { on: "switch-on", off: "stop-now" } },
  },
};

const shared: FieldBindings = {
  name: { name: "name", rules: { maxLength: 200 } },
  badge: { name: "badgeLabel", rules: { maxLength: 60 } },
  value: { name: "value", rules: { min: 0 } },
  // Each scope names its own kind of target: a type by its key, the rest by their ids.
  targets: {
    name: "targets",
    when: whileScope("TERM"),
    choices: {
      operation: listTerms,
      search: { first: { operation: listTerms }, chosen: savedTargets },
      choice: ({ id, displayName, taxonomy }: Term) => ({
        value: id,
        label: `${displayName} · ${taxonomy.name}`,
      }),
    },
  },
  "target-types": {
    name: "targetTypes",
    errors: ["targets"],
    when: whileScope("CONTENT_TYPE"),
    choices: {
      operation: listContentTypes,
      choice: ({ key, name }: ContentType) => (key ? { value: key, label: name || key } : null),
    },
  },
  "target-entries": {
    name: "targetEntries",
    errors: ["targets"],
    when: whileScope("ENTRY"),
    choices: {
      operation: listEntries,
      search: { first: { operation: listEntries }, chosen: savedTargets },
      choice: ({ id, title }: Entry) => (id ? { value: id, label: title || id } : null),
    },
  },
  "target-lists": {
    name: "targetLists",
    errors: ["targets"],
    when: whileScope("PRICE_LIST"),
    choices: {
      operation: listPriceLists,
      choice: ({ id, name }: PriceList) => ({ value: id, label: name }),
    },
  },
  start: { name: "startsAt" },
  end: { name: "endsAt" },
  prio: { name: "priority" },
  stack: { name: "stackable" },
  on: { name: "isActive" },
};

/** The edit page does not draw the currency: a campaign keeps the one it has. */
const withCurrency: FieldBindings = {
  ...shared,
  currency: {
    name: "currencyCode",
    choices: {
      operation: listCurrencies,
      choice: (currency: Currency, _page, _about, reading) => ({
        value: currency.code,
        label: currencyName(currency.code, currency.name, reading),
      }),
    },
  },
};

const create: FormBinding<Campaign> = {
  kind: "form",
  fields: {
    ...withCurrency,
    key: { name: "key", rules: { maxLength: 64 } },
    kind: {
      name: "discountKind",
      values: {
        "percent-off": "PERCENT",
        "fixed-amount-off": "FIXED",
        "price-override": "PRICE_OVERRIDE",
      },
    },
    scope: {
      name: "scope",
      values: {
        everything: "ALL",
        "content-type": "CONTENT_TYPE",
        term: "TERM",
        "specific-entries": "ENTRY",
        "price-list": "PRICE_LIST",
      },
    },
  },
  initial: { discountKind: "PERCENT", scope: "ALL", priority: 0, isActive: true },
  // `?copy=` is how "copy as a new campaign" says which one.
  from: (page) => (page.copy ? campaignAt((params) => params.copy) : undefined),
  initialFrom: (from) => (from ? { ...formValues(from), key: "", isActive: false } : {}),
  request: (values) => ({
    body: {
      key: String(values.key ?? "").trim(),
      ...changes(values),
    } satisfies Body<"createCampaign">,
  }),
  after: (_created: Answer<"createCampaign">, tools) => tools.go("list"),
};

const edited = campaignAt((params) => params.id);

const edit: FormBinding<Campaign> = {
  kind: "form",
  fields: {
    ...shared,
    key: { name: "key" },
    kind: { name: "discountKind", options: kindOptions },
    scope: { name: "scope", options: scopeOptions },
  },
  request: () => {
    throw new Error("The edit page never creates.");
  },
  blocks: {
    "this-campaign-is-on-prices-right-now": {
      kind: "callout",
      source: edited,
      when: ({ active }: Campaign) => active,
    },
    history: { kind: "custom", Component: CampaignHistory },
  },
  edit: {
    source: edited,
    operation: updateCampaign,
    name: (campaign) => campaign.name,
    chips: (campaign, reading) => [statusChip(campaign, reading)],
    initial: formValues,
    request: (values, params, campaign) => ({
      params: { id: params.id ?? campaign.id },
      body: changes({
        ...values,
        currencyCode: campaign.currencyCode ?? "",
      }) satisfies Body<"updateCampaign">,
    }),
    title: "edit-title",
    submit: "edit-submit",
    toast: "edit-toast",
  },
};

const turned = (isActive: boolean) => ({
  request: ({ id }: Campaign) => ({
    params: { id },
    body: { isActive } satisfies Body<"updateCampaign">,
  }),
});

const stop: ConfirmDialogBinding<Campaign> = { kind: "confirm", ...turned(false) };

export const binding: PageBinding = {
  recordName: (campaign: Campaign) => campaign.name,
  views: { list, form: create, edit },
  actions: {
    "stop-now": { when: (campaign: Campaign) => campaign.isActive !== false },
    "switch-on": { when: (campaign: Campaign) => campaign.isActive === false, ...turned(true) },
    "copy-as-a-new-campaign": { query: ({ id }: Campaign) => ({ copy: id }) },
  },
  dialogs: {
    stop,
    delete: { kind: "custom", Component: DeleteCampaignDialog },
  },
};
