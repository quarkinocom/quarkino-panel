import {
  getCollection,
  listCollectionItems,
  listCollections,
  listEntries,
  listTerms,
  listUsers,
  updateCollection,
} from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body, Row } from "@/lib/api/shapes";
import { formatDate, formatDateTime } from "@/lib/format";
import type { FormValues } from "@/lib/forms/types";
import type {
  Chip,
  FieldBindings,
  FormBinding,
  FormDialogBinding,
  ListBinding,
  PageBinding,
  Reading,
  RecordBinding,
  TableBlockBinding,
} from "@/lib/pages/binding";

import { nameOf } from "../users/users";
import { Address } from "./Address";
import { DeleteCollectionDialog } from "./DeleteCollectionDialog";
import { ReorderDialog } from "./ReorderDialog";

type Listed = Row<"listCollections", "collections">;
type Collection = Answer<"getCollection">["collection"];
type Member = Row<"listCollectionItems", "items">;
type Changes = Body<"updateCollection">;

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");

const typeWord = (member: Pick<Member, "memberType">, { words }: Reading) =>
  words(member.memberType === "user" ? "person" : member.memberType);

/** What it is called, or what it is and its id where the server gives no name. */
export const memberName = (member: Member, reading: Reading) =>
  member.name ?? reading.words("member", { type: typeWord(member, reading), id: member.memberId });

export const thisCollection = {
  operation: getCollection,
  pick: (answer: Answer<"getCollection">) => answer.collection,
};

const list: ListBinding<Listed> = {
  kind: "list",
  operation: listCollections,
  rowId: (collection) => collection.id,
  rowName: (collection) => collection.title,
  rowParams: ({ id }) => ({ id }),
  counts: [{ words: "count-total" }],
  filters: { created: { key: "created", range: true } },
  columns: {
    title: { value: (collection) => collection.title, sort: "title" },
    key: { value: (collection) => collection.key, sort: "key" },
    n: { value: (collection) => collection.itemCount },
    updated: { value: (collection) => collection.updatedAt, sort: "updatedAt" },
  },
};

const members: TableBlockBinding<Member> = {
  kind: "table",
  operation: listCollectionItems,
  rowId: (member) => member.id,
  rowName: (member, reading) => memberName(member, reading),
  empty: "no-members",
  columns: {
    p: { value: (member) => member.position },
    m: {
      value: (member, reading) => ({
        title: memberName(member, reading),
        subtitle: member.name === null ? reading.words("nameless") : member.memberId,
      }),
    },
    t: {
      value: (member, reading): Chip => ({
        label: typeWord(member, reading),
        tone: member.memberType === "entry" ? "info" : "neutral",
      }),
    },
    v: {
      value: (member, { words }): Chip =>
        member.visible
          ? { label: words("visible"), tone: "success" }
          : { label: words("hidden"), tone: "warning" },
    },
  },
};

const detail: RecordBinding<Collection> = {
  kind: "record",
  source: thisCollection,
  title: (collection) => collection.title,
  subtitle: (collection, { words }) =>
    words("detail-sub", { key: collection.key, count: collection.itemCount }),
  chips: (_collection, { words }): Chip[] => [{ label: words("live"), tone: "success" }],
  blocks: {
    "members.in-display-order": members,
    "members.collection": {
      kind: "fields",
      rows: {
        key: { value: (collection: Collection) => collection.key },
        title: { value: (collection: Collection) => collection.title },
        purpose: { value: (collection: Collection) => collection.purpose },
        // The version is the time the order was last saved: said as a time,
        // never as the token it is sent back as.
        "order-version": {
          value: (collection: Collection, { locale }: Reading) =>
            collection.version ? formatDateTime(collection.version, { locale }) : null,
        },
        created: {
          value: (collection: Collection, { locale }: Reading) =>
            collection.createdAt ? formatDate(collection.createdAt, { locale }) : null,
        },
      },
    },
    "what-the-site-reads.address": { kind: "custom", Component: Address },
  },
};

const fields: FieldBindings = {
  title: { name: "title", rules: { maxLength: 200 } },
  key: { name: "key", createOnly: true, rules: { maxLength: 64 } },
  purpose: { name: "purpose", rules: { maxLength: 1000 } },
};

const create: FormBinding<Collection> = {
  kind: "form",
  fields,
  request: (values) => ({
    body: {
      title: text(values.title),
      key: text(values.key),
      ...(text(values.purpose) ? { purpose: text(values.purpose) } : {}),
    } satisfies Body<"createCollection">,
  }),
  after: (created: Answer<"createCollection">, tools) =>
    tools.go("detail", { id: created.collection.id }),
};

/** The key is the handle a surface reads by, so it is shown and never sent. */
const edit: FormBinding<Collection> = {
  kind: "form",
  fields,
  request: () => {
    throw new Error("The edit page never creates.");
  },
  edit: {
    source: thisCollection,
    operation: updateCollection,
    name: (collection) => collection.title,
    initial: (collection) => ({
      key: collection.key,
      title: collection.title,
      purpose: collection.purpose,
    }),
    request: (values, params, collection) => ({
      params: { id: params.id ?? collection.id },
      body: {
        title: text(values.title),
        // Empty clears it, which the contract says as `null`.
        purpose: text(values.purpose) || null,
      } satisfies Changes,
    }),
    title: "edit-title",
    submit: "edit-submit",
    toast: "edit-toast",
  },
};

const MEMBER_TYPES = { entry: "entry", term: "term", person: "user" } as const;

const of = (memberType: string) => (values: FormValues) => values.memberType === memberType;

/** What is added is found by a search and sent by its id, which nobody types. */
const add: FormDialogBinding<Collection> = {
  kind: "form",
  fields: {
    memberType: { name: "memberType", values: MEMBER_TYPES },
    entry: {
      name: "entryId",
      when: of("entry"),
      errors: ["memberId"],
      choices: {
        operation: listEntries,
        choice: (row: Row<"listEntries", "entries">) =>
          row.id ? { value: row.id, label: row.title ?? row.slug ?? row.id } : null,
        search: { first: { operation: listEntries } },
      },
    },
    person: {
      name: "userId",
      when: of("user"),
      errors: ["memberId"],
      choices: {
        operation: listUsers,
        choice: (user: Row<"listUsers", "users">) => ({ value: user.id, label: nameOf(user) }),
        search: { first: { operation: listUsers } },
      },
    },
    memberId: {
      name: "termId",
      when: of("term"),
      errors: ["memberId"],
      choices: {
        operation: listTerms,
        // Two taxonomies may each have a term of one name.
        choice: ({ id, displayName, taxonomy }: Row<"listTerms", "terms">) => ({
          value: id,
          label: `${displayName} · ${taxonomy.name}`,
        }),
        search: { first: { operation: listTerms } },
      },
    },
  },
  initial: () => ({ memberType: "entry" }),
  request: ({ memberType, entryId, userId, termId }, _page, collection) => ({
    params: { id: collection.id },
    body: {
      memberType: memberType as Body<"addCollectionItem">["memberType"],
      memberId: text(memberType === "entry" ? entryId : memberType === "user" ? userId : termId),
    } satisfies Body<"addCollectionItem">,
  }),
};

export const binding: PageBinding = {
  recordName: (collection: Collection) => collection.title,
  views: { list, detail, form: create, edit },
  actions: {
    "copy-key": { copies: ({ key }: Collection) => key },
    // A term has no page without its taxonomy, which a member does not name.
    "open-the-record": {
      when: ({ memberType, name }: Member) => name !== null && memberType !== "term",
      href: ({ memberType, memberId }: Member, _page, { person }) =>
        memberType === "entry"
          ? `/content/entries/${encodeURIComponent(memberId)}`
          : person(memberId),
    },
    "save-order": { when: (collection: Collection) => collection.itemCount > 1 },
  },
  dialogs: {
    add,
    remove: {
      kind: "confirm",
      request: (member: Member, page) => ({ params: { id: page.id!, itemId: member.id } }),
    },
    order: { kind: "custom", Component: ReorderDialog },
    delete: { kind: "custom", Component: DeleteCollectionDialog },
  },
};
