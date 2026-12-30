import {
  getCustomerGroup,
  getUser,
  listCustomerGroupMemberships,
  listCustomerMemberships,
  listMembershipPlans,
  getPriceList,
  listCurrencies,
  listCustomerGroups,
  listPriceLists,
  updateCustomerGroup,
  updatePriceList,
} from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body, Row } from "@/lib/api/shapes";
import { currencyName } from "@/lib/format";
import type { FormValues } from "@/lib/forms/types";
import type {
  ActionBinding,
  Chip,
  ChoiceSource,
  ConfirmDialogBinding,
  FieldBindings,
  FormBinding,
  FormDialogBinding,
  ListBinding,
  PageBinding,
  Reading,
  RecordBinding,
  RecordSource,
  TableBlockBinding,
} from "@/lib/pages/binding";

import { instantOf } from "@/lib/pages/instant";
import { perAnswer } from "@/lib/pages/per-answer";

import { pickUser } from "../users/pick";
import { nameOf } from "../users/users";
import { DeletePriceListDialog } from "./DeletePriceListDialog";

type Group = Row<"listCustomerGroups", "groups">;
type PriceList = Row<"listPriceLists", "priceLists">;
type Currency = Row<"listCurrencies", "currencies">;
type GroupChanges = Body<"updateCustomerGroup">;
type GroupCreated = Body<"createCustomerGroup">;
type ListChanges = Body<"updatePriceList">;
type ListCreated = Body<"createPriceList">;
type User = Answer<"getUser">["user"];
/** A group the customer is in; the server answers them strongest first, and the first decides. */
type Held = Answer<"listCustomerGroupMemberships">["groups"][number] & { inForce: boolean };
type Membership = Answer<"listCustomerMemberships">["subscriptions"][number];
type Plan = Row<"listMembershipPlans", "plans">;

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");
const whole = (value: unknown) => (typeof value === "number" ? value : undefined);

/** One group, or one price list, read by its id: a link opens it wherever it sits in the list. */
const thisGroup: RecordSource<Group> = {
  operation: getCustomerGroup,
  pick: (answer: Answer<"getCustomerGroup">) => answer.group,
};

const thisPriceList: RecordSource<PriceList> = {
  operation: getPriceList,
  pick: (answer: Answer<"getPriceList">) => answer.priceList,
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
  choice: (currency: Currency, _page, _about, reading) =>
    currency.isActive === false
      ? null
      : { value: currency.code, label: currencyName(currency.code, currency.name, reading) },
};

const list: ListBinding<Group> = {
  kind: "list",
  operation: listCustomerGroups,
  rowId: (group) => group.id,
  rowName: (group) => group.name,
  rowParams: ({ id }) => ({ id }),
  counts: [{ words: "count-total" }],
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
  counts: [{ words: "count-price-lists" }],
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

/** One customer, by the user the address names. */
const thisCustomer: RecordSource<User> = {
  operation: getUser,
  params: ({ userId }) => ({ id: userId! }),
  pick: ({ user }: Answer<"getUser">) => user,
};

const heldGroups: TableBlockBinding<Held> = {
  kind: "table",
  operation: listCustomerGroupMemberships,
  params: ({ userId }) => ({ userId: userId! }),
  pick: perAnswer(({ groups }: Answer<"listCustomerGroupMemberships">) =>
    groups.map((group, at) => ({ ...group, inForce: at === 0 })),
  ),
  rowId: ({ id }) => id,
  rowName: ({ name }) => name,
  empty: "no-groups",
  columns: {
    g: { value: ({ name, key }) => ({ title: name, subtitle: key }) },
    s: {
      value: ({ inForce }, { words }) =>
        inForce
          ? { label: words("in-force"), tone: "success" }
          : { label: words("weaker"), tone: "neutral" },
    },
    tax: { value: ({ taxExempt }, { words }) => words(taxExempt ? "tax-free" : "taxed") },
  },
};

const STANDING: Record<Membership["status"], [string, Chip["tone"]]> = {
  PENDING: ["sub-pending", "info"],
  ACTIVE: ["sub-active", "success"],
  EXPIRED: ["sub-ended", "neutral"],
  CANCELLED: ["sub-cancelled", "neutral"],
  SUSPENDED: ["sub-suspended", "warning"],
};
const standingOf = (held: Membership, { words }: Reading): Chip => {
  if (held.status === "ACTIVE" && held.inGrace)
    return { label: words("sub-grace"), tone: "warning" };
  const [label, tone] = STANDING[held.status];
  return { label: words(label), tone };
};
/** What can still be taken back: one that has not ended or been taken already. */
const lasting = ({ status }: Membership) =>
  status === "ACTIVE" || status === "PENDING" || status === "SUSPENDED";

const memberships: TableBlockBinding<Membership> = {
  kind: "table",
  operation: listCustomerMemberships,
  params: ({ userId }) => ({ userId: userId! }),
  pick: ({ subscriptions }: Answer<"listCustomerMemberships">) => subscriptions,
  rowId: ({ id }) => id,
  rowName: ({ planName, planKey }) => planName ?? planKey,
  empty: "no-memberships",
  columns: {
    p: { value: ({ planName, planKey }) => ({ title: planName ?? planKey, subtitle: planKey }) },
    src: {
      value: ({ source }, { words }) =>
        source === "PURCHASED"
          ? { label: words("bought"), tone: "neutral" }
          : { label: words("given"), tone: "info" },
    },
    st: { value: standingOf },
    from: { value: ({ startsAt }) => startsAt },
    to: { value: ({ endsAt }) => endsAt },
  },
};

const customer: RecordBinding<User> = {
  kind: "record",
  source: thisCustomer,
  title: (user) => nameOf(user) || user.email || "",
  subtitle: (user) => user.email ?? "",
  blocks: {
    "groups.groups-strongest-first": heldGroups,
    "memberships.bought-and-given-newest-first": memberships,
  },
};

/** The customer is found first; the page opens on their groups and memberships. */
const lookup: FormDialogBinding<unknown> = {
  kind: "form",
  fields: { who: pickUser("userId") },
  request: (values) => ({ params: { userId: text(values.userId) } }),
  after: (_answer, tools, values) => tools.go("customer", { userId: text(values.userId) }),
};

const addGroup: FormDialogBinding<User> = {
  kind: "form",
  fields: {
    g: {
      name: "groupKey",
      choices: {
        operation: listCustomerGroups,
        choice: ({ key, name }: Group) => ({ value: key, label: name }),
      },
    },
  },
  request: (values, { userId }) => ({
    params: { userId: userId! },
    body: {
      groupKey: text(values.groupKey),
      member: true,
    } satisfies Body<"setCustomerGroupMembership">,
  }),
};

const removeGroup: ConfirmDialogBinding<Held> = {
  kind: "confirm",
  request: ({ key }, { userId }) => ({
    params: { userId: userId! },
    body: { groupKey: key, member: false } satisfies Body<"setCustomerGroupMembership">,
  }),
};

const grant: FormDialogBinding<User> = {
  kind: "form",
  fields: {
    plan: {
      name: "planId",
      choices: {
        operation: listMembershipPlans,
        choice: ({ id, name, active }: Plan) => (active ? { value: id, label: name } : null),
      },
    },
    end: { name: "endsAt" },
    reason: { name: "reason", rules: { maxLength: 500 } },
  },
  request: (values, { userId }) => ({
    params: { userId: userId! },
    body: {
      planId: text(values.planId),
      reason: text(values.reason),
      ...(text(values.endsAt) ? { endsAt: instantOf(text(values.endsAt), "23:59") } : {}),
    } satisfies Body<"grantCustomerMembership">,
  }),
};

const revoke: FormDialogBinding<Membership> = {
  kind: "form",
  fields: { reason: { name: "reason", rules: { maxLength: 500 } } },
  request: (values, { userId }, held) => ({
    params: { userId: userId!, subscriptionId: held.id },
    body: { reason: text(values.reason) } satisfies Body<"revokeCustomerMembership">,
  }),
};

export const binding: PageBinding = {
  recordName: (record: Group | PriceList | Held | Membership | User) =>
    "planKey" in record
      ? (record.planName ?? record.planKey)
      : "name" in record
        ? record.name
        : nameOf(record),
  views: {
    list,
    group: detail,
    groupForm: createGroup,
    groupEdit: editGroup,
    priceLists,
    priceListForm: createPriceList,
    priceListEdit: editPriceList,
    customer,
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
    // Everybody is in the default group; it is not left by hand.
    "remove-from-the-group": { when: (held: Held) => !held.isDefault } as ActionBinding<unknown>,
    revoke: { when: lasting } as ActionBinding<unknown>,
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
    lookup,
    addGroup: addGroup as FormDialogBinding<unknown>,
    removeGroup: removeGroup as ConfirmDialogBinding<unknown>,
    grant: grant as FormDialogBinding<unknown>,
    revoke: revoke as FormDialogBinding<unknown>,
  },
};
