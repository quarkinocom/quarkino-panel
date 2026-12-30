import { getPerson, listPeople, listRemarks } from "@/lib/api/generated/quarkino-operations";
import type { Answer, Row } from "@/lib/api/shapes";
import type {
  ListBinding,
  PageBinding,
  Reading,
  RecordBinding,
  TimelineBlockBinding,
} from "@/lib/pages/binding";

import { savedViewsFor } from "../saved-views";
import { ExportPeopleDialog } from "./ExportPeopleDialog";
import { ordersOf, personName, relationName, type Person, type Relation } from "./people";
import { TheirRecords } from "./TheirRecords";

type Remark = Row<"listRemarks", "remarks">;

const list: ListBinding<Person> = {
  kind: "list",
  operation: listPeople,
  savedViews: savedViewsFor("people", listPeople.list),
  rowId: ({ id }) => id,
  rowName: personName,
  rowParams: ({ id }) => ({ id }),
  counts: [{ words: "count-total" }],
  columns: {
    name: { value: (person, reading) => ({ title: personName(person, reading) }), sort: "name" },
    email: { value: ({ email }) => email, empty: "no-address-here" },
    phone: { value: ({ phone }) => phone, empty: "no-phone-here" },
    rel: {
      value: ({ relations }, reading) =>
        relations.map((one) => ({ label: relationName(one, reading), tone: "neutral" as const })),
    },
    // Only for whoever may read orders: for the rest the answer says nothing of them.
    orders: { value: (person) => ordersOf(person)?.count },
    first: { value: ({ firstRelationAt }) => firstRelationAt },
    last: { value: ({ lastRelationAt }) => lastRelationAt, sort: "lastRelationAt" },
  },
  filters: {},
};

const remarks: TimelineBlockBinding<Remark> = {
  kind: "timeline",
  operation: listRemarks,
  params: ({ id }) => ({ targetType: "user", targetId: id ?? "" }),
  rowId: ({ id }) => id,
  rowName: ({ body }) => body,
  empty: "no-notes",
  entry: ({ body, author, createdAt }) => ({
    title: body,
    detail: author?.displayName,
    at: createdAt,
  }),
};

/** One figure per currency, side by side. They are never added up. */
const spent = (person: Person, { money }: Reading) =>
  ordersOf(person)
    ?.spend?.map(({ totalMinor, currency }) => money(totalMinor, currency))
    .join(" · ") || null;

const detail: RecordBinding<Person> = {
  kind: "record",
  source: { operation: getPerson, pick: ({ person }: Answer<"getPerson">) => person },
  title: personName,
  chips: ({ relations }, { words }) => [
    { label: words("kinds", { count: relations.length }), tone: "info" },
  ],
  blocks: {
    "overview.stats": {
      kind: "stats",
      items: {
        "orders-here": { value: (person: Person) => ordersOf(person)?.count },
        "spent-here": { value: spent, empty: "nothing-spent" },
        "last-paid": {
          value: (person: Person) => ordersOf(person)?.lastPaidAt,
          empty: "never-paid",
        },
      },
    },
    "overview.how-to-reach-them-as-held-here": {
      kind: "fields",
      rows: {
        "first-name": { value: ({ firstName }: Person) => firstName },
        "last-name": { value: ({ lastName }: Person) => lastName },
        email: { value: ({ email }: Person) => email, empty: "no-address-here" },
        phone: { value: ({ phone }: Person) => phone, empty: "no-phone-here" },
      },
    },
    "overview.how-they-are-related": {
      kind: "table",
      operation: getPerson,
      pick: ({ person }: Answer<"getPerson">) => person.relations,
      rowId: ({ key }: Relation) => key,
      rowName: relationName,
      columns: {
        k: {
          value: (one: Relation, reading) => ({
            title: relationName(one, reading),
            subtitle: one.key,
          }),
        },
        f: { value: ({ firstAt }: Relation) => firstAt },
        l: { value: ({ lastAt }: Relation) => lastAt },
      },
      empty: "no-relations",
    },
    "overview.in-this-organisation": { kind: "custom", Component: TheirRecords, framed: true },
    "overview.this-organisation-s-notes": remarks,
    "overview.no-address-in-this-organisation-s-records": {
      kind: "callout",
      when: ({ email, phone }: Person) => !email && !phone,
    },
  },
};

export const binding: PageBinding = {
  views: { list, detail },
  dialogs: { export: { kind: "custom", Component: ExportPeopleDialog } },
};
