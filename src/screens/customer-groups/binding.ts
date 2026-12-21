import {
  listCurrencies,
  listCustomerGroups,
  listPriceLists,
  updateCustomerGroup,
  updatePriceList,
} from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body, Row } from "@/lib/api/shapes";
import type { FormValues } from "@/lib/forms/types";
import type {
  ActionBinding,
  Chip,
  ChoiceSource,
  ConfirmDialogBinding,
  FieldBindings,
  FormBinding,
  ListBinding,
  PageBinding,
  Reading,
  RecordBinding,
  RecordSource,
  TableBlockBinding,
} from "@/lib/pages/binding";

import { DeletePriceListDialog } from "./DeletePriceListDialog";

type Group = Row<"listCustomerGroups", "groups">;
type PriceList = Row<"listPriceLists", "priceLists">;
type Currency = Row<"listCurrencies", "currencies">;
type GroupChanges = Body<"updateCustomerGroup">;
type GroupCreated = Body<"createCustomerGroup">;
type ListChanges = Body<"updatePriceList">;
type ListCreated = Body<"createPriceList">;

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");
const whole = (value: unknown) => (typeof value === "number" ? value : undefined);

/** There is no get-one: a group or a list is read out of the list's largest page. */
const WHOLE_LIST = { pageSize: "100" };

const thisGroup: RecordSource<Group> = {
  operation: listCustomerGroups,
  query: () => WHOLE_LIST,
  pick: (answer: Answer<"listCustomerGroups">, page) =>
    answer.groups.find((group) => group.id === page.id),
};

const thisPriceList: RecordSource<PriceList> = {
  operation: listPriceLists,
  query: () => WHOLE_LIST,
  pick: (answer: Answer<"listPriceLists">, page) =>
    answer.priceLists.find((list) => list.id === page.id),
};

const display = (group: Group, { words }: Reading) =>
  words(group.priceDisplayMode === "INCLUSIVE" ? "including-tax" : "excluding-tax");

const traits = (group: Group, { words }: Reading): Chip[] => [
  ...(group.isDefault ? [{ label: words("default"), tone: "info" as const }] : []),
  ...(group.taxExempt ? [{ label: words("tax-free"), tone: "warning" as const }] : []),
];

const standing = (list: PriceList, { words }: Reading): Chip => {
  const now = Date.now();
  if (!list.isActive) return { label: words("list-off"), tone: "neutral" };
  if (list.validFrom && Date.parse(list.validFrom) > now)
    return { label: words("scheduled"), tone: "info" };
  if (list.validTo && Date.parse(list.validTo) <= now)
    return { label: words("ended"), tone: "neutral" };
  return { label: words("list-on"), tone: "success" };
};

/** The groups, whole: every list asks them in one page of up to a hundred. */
const groups: ChoiceSource = {
  operation: listCustomerGroups,
  choice: (group: Group) => ({ value: group.id, label: group.name }),
};

const currencies: ChoiceSource = {
  operation: listCurrencies,
  choice: (currency: Currency) =>
    currency.isActive === false
      ? null
      : { value: currency.code, label: `${currency.code} · ${currency.name}` },
};

const list: ListBinding<Group> = {
  kind: "list",
  operation: listCustomerGroups,
  rowId: (group) => group.id,
  rowName: (group) => group.name,
  rowParams: ({ id }) => ({ id }),
  filters: { created: { key: "created", range: true } },
  columns: {
    name: { value: (group) => ({ title: group.name, subtitle: group.key }), sort: "key" },
    flags: { value: traits },
    show: { value: display },
    order: { value: (group) => group.sortOrder, sort: "sortOrder" },
    members: { value: (group) => group.memberCount },
  },
};

const listsOfGroup: TableBlockBinding<PriceList> = {
  kind: "table",
  operation: listPriceLists,
  query: ({ id }) => ({ filters: { groupId: id ?? "" } }),
  rowId: (priceList) => priceList.id,
  rowName: (priceList) => priceList.name,
  rowParams: ({ id }) => ({ id }),
  empty: "no-lists",
  columns: {
    n: { value: (priceList) => ({ title: priceList.name, subtitle: priceList.key }) },
    c: { value: (priceList) => priceList.currencyCode },
    p: { value: (priceList) => priceList.priority },
    s: { value: standing },
  },
};

const detail: RecordBinding<Group> = {
  kind: "record",
  source: thisGroup,
  title: (group) => group.name,
  subtitle: (group, { words }) =>
    words("group-sub", {
      key: group.key,
      count: group.memberCount ?? 0,
      order: group.sortOrder ?? 0,
    }),
  chips: (group, reading) => [
    ...traits(group, reading),
    { label: display(group, reading), tone: "neutral" },
  ],
  blocks: {
    "overview.stats": {
      kind: "stats",
      items: { members: { value: (group: Group) => group.memberCount } },
    },
    "overview.this-group-s-price-lists": listsOfGroup,
    "overview.settings": {
      kind: "fields",
      rows: {
        key: { value: (group: Group) => group.key },
        "tax-exempt": { value: (group: Group) => group.taxExempt },
        "price-display": { value: display },
        strength: { value: (group: Group) => group.sortOrder },
        default: { value: (group: Group) => group.isDefault },
      },
    },
  },
};

const groupFields: FieldBindings = {
  name: { name: "name", rules: { maxLength: 200 } },
  key: { name: "key", rules: { maxLength: 64 } },
  order: { name: "sortOrder" },
  tax: { name: "taxExempt" },
  mode: {
    name: "priceDisplayMode",
    values: { "including-tax": "INCLUSIVE", "excluding-tax": "EXCLUSIVE" },
  },
  def: { name: "isDefault" },
};

/** The edit page draws the same choice as a select, which has no options of its own. */
const groupEditFields: FieldBindings = {
  ...groupFields,
  mode: {
    name: "priceDisplayMode",
    options: ({ words }) => [
      { value: "INCLUSIVE", label: words("including-tax") },
      { value: "EXCLUSIVE", label: words("excluding-tax") },
    ],
  },
};

const mode = (value: unknown) => (value === "EXCLUSIVE" ? "EXCLUSIVE" : "INCLUSIVE");

const createGroup: FormBinding<Group> = {
  kind: "form",
  fields: groupFields,
  initial: { priceDisplayMode: "INCLUSIVE" },
  request: (values: FormValues) => ({
    body: {
      name: text(values.name),
      key: text(values.key),
      taxExempt: Boolean(values.taxExempt),
      priceDisplayMode: mode(values.priceDisplayMode),
      isDefault: Boolean(values.isDefault),
      ...(whole(values.sortOrder) !== undefined ? { sortOrder: whole(values.sortOrder) } : {}),
    } satisfies GroupCreated,
  }),
  after: (created: Answer<"createCustomerGroup">, tools) =>
    tools.go("group", { id: created.group.id }),
};

const editGroup: FormBinding<Group> = {
  kind: "form",
  fields: groupEditFields,
  request: () => {
    throw new Error("The edit page never creates.");
  },
  edit: {
    source: thisGroup,
    operation: updateCustomerGroup,
    name: (group) => group.name,
    initial: (group) => ({
      name: group.name,
      key: group.key,
      sortOrder: group.sortOrder,
      taxExempt: group.taxExempt,
      priceDisplayMode: group.priceDisplayMode,
      isDefault: group.isDefault,
    }),
    request: (values, params, group) => ({
      params: { id: params.id ?? group.id },
      body: {
        name: text(values.name),
        taxExempt: Boolean(values.taxExempt),
        priceDisplayMode: mode(values.priceDisplayMode),
        // Only turned on from here: another group is made the default to end it.
        ...(values.isDefault && !group.isDefault ? { isDefault: true } : {}),
        ...(whole(values.sortOrder) !== undefined ? { sortOrder: whole(values.sortOrder) } : {}),
      } satisfies GroupChanges,
    }),
    title: "edit-title",
    submit: "edit-submit",
    toast: "edit-toast",
  },
};

const priceLists: ListBinding<PriceList> = {
  kind: "list",
  operation: listPriceLists,
  rowId: (priceList) => priceList.id,
  rowName: (priceList) => priceList.name,
  rowParams: ({ id }) => ({ id }),
  filters: {
    group: { key: "groupId", choices: groups },
    currency: { key: "currencyCode", choices: currencies },
    created: { key: "created", range: true },
  },
  columns: {
    name: { value: (priceList) => ({ title: priceList.name, subtitle: priceList.key }) },
    cur: { value: (priceList) => priceList.currencyCode },
    prio: { value: (priceList) => priceList.priority, sort: "priority" },
    when: { value: (priceList) => priceList.validTo },
    status: { value: standing },
    on: {
      value: (priceList) => priceList.isActive,
      toggle: { on: "switch-on", off: "switch-off" },
    },
  },
};

const priceListFields: FieldBindings = {
  name: { name: "name", rules: { maxLength: 200 } },
  key: { name: "key", rules: { maxLength: 64 } },
  cur: { name: "currencyCode", choices: currencies },
  grp: { name: "groupId", choices: groups },
  prio: { name: "priority" },
  on: { name: "isActive" },
  from: { name: "validFrom" },
  to: { name: "validTo" },
};

/** The key and the currency are shown and never sent: neither can change. */
const priceListEditFields: FieldBindings = {
  ...priceListFields,
  cur: { name: "currencyCode" },
};

const day = (value: unknown) => text(value) || null;

const createPriceList: FormBinding<PriceList> = {
  kind: "form",
  fields: priceListFields,
  request: (values: FormValues) => ({
    body: {
      name: text(values.name),
      key: text(values.key),
      currencyCode: text(values.currencyCode).toUpperCase(),
      groupId: text(values.groupId) || null,
      isActive: Boolean(values.isActive),
      validFrom: day(values.validFrom),
      validTo: day(values.validTo),
      ...(whole(values.priority) !== undefined ? { priority: whole(values.priority) } : {}),
    } satisfies ListCreated,
  }),
  after: (created: Answer<"createPriceList">, tools) =>
    tools.go("priceListEdit", { id: created.priceList.id }),
};

const editPriceList: FormBinding<PriceList> = {
  kind: "form",
  fields: priceListEditFields,
  request: () => {
    throw new Error("The edit page never creates.");
  },
  edit: {
    source: thisPriceList,
    operation: updatePriceList,
    name: (priceList) => priceList.name,
    initial: (priceList) => ({
      name: priceList.name,
      key: priceList.key,
      currencyCode: priceList.currencyCode,
      groupId: priceList.groupId,
      priority: priceList.priority,
      isActive: priceList.isActive,
      validFrom: priceList.validFrom,
      validTo: priceList.validTo,
    }),
    request: (values, params, priceList) => ({
      params: { id: params.id ?? priceList.id },
      body: {
        name: text(values.name),
        groupId: text(values.groupId) || null,
        isActive: Boolean(values.isActive),
        validFrom: day(values.validFrom),
        validTo: day(values.validTo),
        ...(whole(values.priority) !== undefined ? { priority: whole(values.priority) } : {}),
      } satisfies ListChanges,
    }),
    title: "edit-title",
    submit: "edit-submit",
    toast: "edit-toast",
  },
};

const only = (request: ConfirmDialogBinding<Group>["request"]): ConfirmDialogBinding<Group> => ({
  kind: "confirm",
  request,
});

const turned = (isActive: boolean): ActionBinding<PriceList> => ({
  when: (priceList) => priceList.isActive !== isActive,
  request: ({ id }) => ({ params: { id }, body: { isActive } satisfies ListChanges }),
});

const deleteGroup: ConfirmDialogBinding<Group> = {
  ...only(({ id }) => ({ params: { id } })),
  after: (_answer, tools, group, page) => {
    // On its own page there is nothing left to read.
    if (page.id === group.id) tools.go("list");
  },
};

export const binding: PageBinding = {
  recordName: (record: Group | PriceList) => record.name,
  views: {
    list,
    group: detail,
    groupForm: createGroup,
    groupEdit: editGroup,
    priceLists,
    priceListForm: createPriceList,
    priceListEdit: editPriceList,
  },
  actions: {
    // The strongest of every other group's claims is the server's: this only offers what is not so yet.
    "make-default": { when: (group: Group) => !group.isDefault },
    "charge-tax-again": { when: (group: Group) => group.taxExempt },
    "this-group-s-price-lists": {
      query: (group: Group) => ({ "f.groupId": group.id }),
    },
    "switch-off": turned(false) as ActionBinding<unknown>,
    "switch-on": turned(true) as ActionBinding<unknown>,
  },
  dialogs: {
    makeDefault: only(({ id }) => ({
      params: { id },
      body: { isDefault: true } satisfies GroupChanges,
    })),
    taxExempt: only(({ id }) => ({
      params: { id },
      body: { taxExempt: false } satisfies GroupChanges,
    })),
    deleteGroup,
    deletePriceList: { kind: "custom", Component: DeletePriceListDialog },
  },
};
