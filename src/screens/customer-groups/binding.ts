import {
  getUser,
  listCustomerGroupMemberships,
  listCustomerMemberships,
  listUsers,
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

import { instantOf } from "@/lib/instant";
import { perAnswer } from "@/lib/pages/per-answer";

import { pickUser } from "../users/pick";
import { nameOf } from "../users/users";
import { RenewalsDialog } from "../membership-plans/RenewalsDialog";
import { endOf, renews } from "../membership-plans/memberships";
import { DeleteGroupDialog } from "./DeleteGroupDialog";
import { DeletePriceListDialog } from "./DeletePriceListDialog";
import { GroupFigures } from "./GroupFigures";
import { thisGroup, validity, type Group, type Membership, type PriceList } from "./groups";
import { GroupHistory, PriceListHistory } from "./group-history";
import { RemoveMemberDialog } from "./member-dialogs";
import { RevokeDialog, UsageDialog } from "./membership-dialogs";

type Currency = Row<"listCurrencies", "currencies">;
type GroupChanges = Body<"updateCustomerGroup">;
type GroupCreated = Body<"createCustomerGroup">;
type ListChanges = Body<"updatePriceList">;
type ListCreated = Body<"createPriceList">;
type User = Answer<"getUser">["user"];
type Member = Row<"listUsers", "users">;
/** A group the customer is in, strongest first; the server says which one is in force. */
type Held = Answer<"listCustomerGroupMemberships">["groups"][number] & { inForce: boolean };
type Plan = Row<"listMembershipPlans", "plans">;

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");
const whole = (value: unknown) => (typeof value === "number" ? value : undefined);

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

/** Asked only of who runs the instance: to anybody else the server says so in the table's place. */
const members: TableBlockBinding<Member> = {
  kind: "table",
  operation: listUsers,
  query: ({ id }) => ({ filters: { group: id ?? "" } }),
  rowId: ({ id }) => id,
  rowName: (user) => nameOf(user) || (user.email ?? user.id),
  rowParams: ({ id }) => ({ userId: id }),
  empty: "no-members",
  columns: {
    name: { value: nameOf },
    mail: { value: ({ email, phone }) => email ?? phone },
    st: {
      value: ({ status }, { words }) =>
        status === "ACTIVE"
          ? { label: words("member-active"), tone: "success" }
          : { label: words("member-disabled"), tone: "danger" },
    },
    last: { value: ({ lastLoginAt }) => lastLoginAt },
  },
};

const detail: RecordBinding<Group> = {
  kind: "record",
  source: thisGroup,
  title: (group) => group.name,
  subtitle: (group, { words }) =>
    words("group-sub", {
      key: group.key,
      order: group.sortOrder ?? 0,
    }),
  chips: (group, reading) => [
    // Told only to who runs the instance.
    ...(group.memberCount === undefined
      ? []
      : [
          {
            label: reading.words("members-count", { count: group.memberCount }),
            tone: "info" as const,
          },
        ]),
    ...traits(group, reading),
    { label: display(group, reading), tone: "neutral" },
  ],
  blocks: {
    "overview.stats": { kind: "custom", Component: GroupFigures },
    "members.members-of-this-group": members,
    "history.timeline": { kind: "custom", Component: GroupHistory },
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
    state: {
      key: "state",
      options: ({ words }) =>
        ["running", "scheduled", "ended", "off"].map((value) => ({
          value,
          label: words(`figure-${value}`),
        })),
    },
    currency: { key: "currencyCode", choices: currencies },
    created: { key: "created", range: true },
  },
  columns: {
    name: { value: (priceList) => ({ title: priceList.name, subtitle: priceList.key }) },
    cur: { value: (priceList) => priceList.currencyCode },
    prio: { value: (priceList) => priceList.priority, sort: "priority" },
    grp: {
      value: ({ groupId }, { words }) =>
        groupId ?? [{ label: words("everybody"), tone: "neutral" }],
      names: groups,
    },
    when: { value: validity },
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
  blocks: { history: { kind: "custom", Component: PriceListHistory } },
  edit: {
    source: thisPriceList,
    operation: updatePriceList,
    name: (priceList) => priceList.name,
    chips: (priceList, reading) => [standing(priceList, reading)],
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

/** One customer, by the user the address names. */
const thisCustomer: RecordSource<User> = {
  operation: getUser,
  params: ({ userId }) => ({ id: userId! }),
  pick: ({ user }: Answer<"getUser">) => user,
};

type Effective = Answer<"listCustomerGroupMemberships">["effective"];

/** What they are priced by now: a group of their own, or the shop's default for who is in none. */
const inForce: RecordSource<Effective> = {
  operation: listCustomerGroupMemberships,
  params: ({ userId }) => ({ userId: userId! }),
  pick: ({ effective }: Answer<"listCustomerGroupMemberships">) => effective,
};

const heldGroups: TableBlockBinding<Held> = {
  kind: "table",
  operation: listCustomerGroupMemberships,
  params: ({ userId }) => ({ userId: userId! }),
  pick: perAnswer(({ effective, groups }: Answer<"listCustomerGroupMemberships">) =>
    groups.map((group) => ({ ...group, inForce: group.id === effective.id })),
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
    to: { value: endOf },
  },
};

const customer: RecordBinding<User> = {
  kind: "record",
  source: thisCustomer,
  title: (user) => nameOf(user) || user.email || "",
  subtitle: (user) => user.email ?? "",
  blocks: {
    "groups.groups-strongest-first": heldGroups,
    "groups.group-in-force": {
      kind: "fields",
      source: inForce,
      rows: {
        group: { value: ({ name }: Effective) => name },
        "only-the-shop-s-default": { value: ({ implicit }: Effective) => implicit },
      },
    },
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
  // The server's sentence for this one speaks to the customer.
  saysInstead: {
    "membership.already_active_in_category": { field: "planId", words: "already-in-category" },
  },
  fields: {
    plan: {
      name: "planId",
      choices: {
        operation: listMembershipPlans,
        choice: ({ id, name, active }: Plan) => (active ? { value: id, label: name } : null),
      },
    },
    end: { name: "endsAt", errors: ["membership.grant_ends_in_past"] },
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
    renewals: { when: renews } as ActionBinding<unknown>,
    // Whether its plan has an allowance is not in the row: the server says so when it has none.
    "record-use-of-the-allowance": {
      when: ({ status }: Membership) => status === "ACTIVE",
    } as ActionBinding<unknown>,
    // Every group is refused but this one always: another is made the default first.
    delete: { when: (group: Group) => !group.isDefault } as ActionBinding<unknown>,
    "all-with-the-users-filters": {
      href: (_group, { id }) => `/people/users?f.group=${encodeURIComponent(id ?? "")}`,
    },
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
    deleteGroup: { kind: "custom", Component: DeleteGroupDialog },
    inUse: { kind: "custom", Component: DeleteGroupDialog },
    removeMember: { kind: "custom", Component: RemoveMemberDialog },
    usage: { kind: "custom", Component: UsageDialog },
    renewals: { kind: "custom", Component: RenewalsDialog },
    deletePriceList: { kind: "custom", Component: DeletePriceListDialog },
    lookup,
    addGroup: addGroup as FormDialogBinding<unknown>,
    removeGroup: removeGroup as ConfirmDialogBinding<unknown>,
    grant: grant as FormDialogBinding<unknown>,
    revoke: { kind: "custom", Component: RevokeDialog },
  },
};
