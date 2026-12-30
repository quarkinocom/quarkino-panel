import {
  getCase,
  listBulkActions,
  listCases,
  listContentTypes,
  listLabels,
  listUsers,
  runBulkAction,
} from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body, Row } from "@/lib/api/shapes";
import { metaLine } from "@/lib/format";
import type {
  BulkAskBinding,
  Chip,
  FieldBinding,
  FieldChoice,
  FormDialogBinding,
  ListBinding,
  PageBinding,
  Reading,
  RecordBinding,
  TableBlockBinding,
  TimelineBlockBinding,
} from "@/lib/pages/binding";

import { OnePerson } from "../people/OnePerson";
import { nameOf } from "../users/users";

type Item = Row<"listCases", "items">;
type Case = Answer<"getCase">;
type Document = NonNullable<Case["documents"]>[number];
type Event = NonNullable<Case["timeline"]>[number];

// The contract lets every field of a case be missing. A row with no id has no page of its own,
// so it carries no id here and no action that needs one is offered for it.
const idOf = ({ id }: { id?: string }): string => id ?? "";

/** The statuses are the words of each case type, so the tone is guessed from the few every type shares. */
const TONES: Record<string, Chip["tone"]> = {
  approved: "success",
  rejected: "danger",
  needs_info: "warning",
  submitted: "info",
  in_review: "info",
  draft: "neutral",
  closed: "neutral",
};
const statusChip = (status: string): Chip => ({ label: status, tone: TONES[status] ?? "neutral" });

const documentChip = (status: string, { words }: Reading): Chip =>
  status === "approved"
    ? { label: words("doc-approved"), tone: "success" }
    : status === "rejected"
      ? { label: words("doc-rejected"), tone: "danger" }
      : status === "pending"
        ? { label: words("doc-pending"), tone: "warning" }
        : { label: status, tone: "neutral" };

const text = (value: unknown): string => (typeof value === "string" ? value.trim() : "");

/** A label is sent by its key, which is what core's bulk label actions take. */
const labelAsk: BulkAskBinding = {
  key: "label",
  label: "bulk-label",
  choices: {
    operation: listLabels,
    choice: (label: Row<"listLabels", "labels">) =>
      label.canApply === false
        ? null
        : { value: label.key, label: label.displayName ?? label.name },
  },
};

const list: ListBinding<Item> = {
  kind: "list",
  operation: listCases,
  Above: OnePerson,
  rowId: idOf,
  rowName: (one) => one.trackingCode ?? "",
  rowParams: (one) => ({ id: idOf(one) }),
  counts: [{ words: "count-total" }],
  figures: [
    {
      name: "waiting",
      words: "figure-waiting",
      filter: { key: "waiting", value: "true" },
      tone: "warning",
    },
  ],
  filters: {
    type: {
      key: "contentTypeId",
      choices: {
        operation: listContentTypes,
        choice: (type: Row<"listContentTypes", "contentTypes">): FieldChoice | null =>
          type.id ? { value: type.id, label: type.name ?? type.id } : null,
      },
    },
    submitted: { key: "created", range: true },
  },
  columns: {
    code: { value: (one) => one.trackingCode },
    entry: {
      value: (one) => ({ title: one.entryTitle ?? one.trackingCode ?? "", subtitle: one.typeKey }),
    },
    owner: { value: (one) => one.ownerEmail },
    status: { value: (one) => (one.status ? statusChip(one.status) : null), sort: "status" },
    who: {
      value: (one) =>
        one.assignee ? { title: one.assignee.displayName, subtitle: one.assigneeEmail } : null,
    },
    sub: { value: (one) => one.submittedAt },
    upd: { value: (one) => one.updatedAt, sort: "updatedAt" },
  },
  bulk: {
    operation: runBulkAction,
    offered: listBulkActions,
    params: { resource: "cases" },
    acts: {
      "set-status": "set_status",
      label: "apply_label",
      "remove-a-label": "remove_label",
    },
    most: 200,
    subject: "cases",
    asks: {
      "set-status": [
        {
          key: "status",
          label: "bulk-status",
          // A case's statuses are its type's: those of the first one ticked are
          // offered, and a case of another type says so on its own row.
          choices: {
            operation: getCase,
            pick: (answer: Case) => answer.statuses ?? [],
            choice: (one: string): FieldChoice => ({ value: one, label: one }),
          },
          ofFirst: true,
        },
        { key: "note", label: "bulk-note", kind: "text", optional: true },
      ],
      label: [labelAsk],
      "remove-a-label": [labelAsk],
    },
  },
};

const documents: TableBlockBinding<Document> = {
  kind: "table",
  operation: getCase,
  pick: (answer: Case) => answer.documents ?? [],
  rowId: (one) => one.id,
  rowName: (one) => one.type,
  empty: "no-documents",
  columns: {
    type: { value: (one) => one.type },
    st: { value: (one, reading) => documentChip(one.status, reading) },
    note: { value: (one) => one.reviewerNote },
    at: { value: (one) => one.createdAt },
  },
};

const timeline: TimelineBlockBinding<Event> = {
  kind: "timeline",
  operation: getCase,
  pick: (answer: Case) => answer.timeline ?? [],
  rowId: (one) => `${one.at ?? ""}/${one.type ?? ""}/${one.actorId ?? ""}`,
  rowName: (one) => one.type ?? "",
  empty: "no-timeline",
  entry: (one, reading) => ({
    title:
      one.fromStatus && one.toStatus
        ? reading.words("moved", { from: one.fromStatus, to: one.toStatus })
        : (one.type ?? ""),
    detail: metaLine(
      [one.actor && reading.words("by", { name: one.actor.displayName }), one.note],
      reading,
    ),
    at: one.at ?? "",
  }),
};

const detail: RecordBinding<Case> = {
  kind: "record",
  source: { operation: getCase },
  title: (one) => one.trackingCode ?? "",
  subtitle: (one, reading) => metaLine([one.entryTitle, one.typeKey, one.ownerEmail], reading),
  chips: (one, { words }) => [
    ...(one.status ? [statusChip(one.status)] : []),
    ...(one.editableByCustomer ? [{ label: words("editable"), tone: "info" as const }] : []),
    {
      label: one.assignee ? words("assignee", { name: one.assignee.displayName }) : words("nobody"),
      tone: "neutral" as const,
    },
  ],
  blocks: {
    "answers.documents": documents,
    "answers.case": {
      kind: "fields",
      rows: {
        assignee: { value: (one: Case) => one.assignee?.displayName },
        created: { value: (one: Case) => one.createdAt },
        updated: { value: (one: Case) => one.updatedAt },
      },
    },
    "timeline.what-happened": timeline,
  },
};

/** Anyone: the server refuses a person who may not handle cases. */
const assignee: FieldBinding = {
  name: "assigneeId",
  choices: {
    operation: listUsers,
    search: {
      first: { operation: listUsers },
      chosen: (about: Item | Case | undefined) =>
        about?.assignee ? { value: about.assignee.id, label: about.assignee.displayName } : null,
    },
    choice: (user: Row<"listUsers", "users">): FieldChoice => ({
      value: user.id,
      label: nameOf(user),
    }),
  },
};

const assign: FormDialogBinding<Item | Case> = {
  kind: "form",
  fields: { assignee },
  initial: (one) => ({ assigneeId: one.assignedToId ?? "" }),
  request: ({ assigneeId }, _page, one) => ({
    params: { id: idOf(one) },
    // Empty clears it, which the contract says as `null`.
    body: { assigneeId: text(assigneeId) || null } satisfies Body<"assignCase">,
  }),
};

const status: FormDialogBinding<Case> = {
  kind: "form",
  fields: {
    status: {
      name: "status",
      // The ones of this case's own type, but where it already is.
      choices: {
        operation: getCase,
        pick: (answer: Case) => answer.statuses ?? [],
        choice: (one: string, _page, about: Case | undefined): FieldChoice | null =>
          about && one === about.status ? null : { value: one, label: one },
      },
    },
    note: { name: "note", rules: { maxLength: 2000 }, required: false },
  },
  request: ({ status: next, note }, _page, one) => ({
    params: { id: idOf(one) },
    body: {
      status: text(next),
      ...(text(note) ? { note: text(note) } : {}),
    } satisfies Body<"updateCaseStatus">,
  }),
};

const review: FormDialogBinding<Document> = {
  kind: "form",
  fields: {
    status: { name: "status", values: { approve: "approved", reject: "rejected" } },
    note: { name: "note", rules: { maxLength: 2000 }, required: false },
  },
  initial: () => ({ status: "rejected" }),
  request: ({ status: decision, note }, page, one) => ({
    params: { id: page.id ?? "", docId: one.id },
    body: {
      status: decision as Body<"reviewCaseDocument">["status"],
      ...(text(note) ? { note: text(note) } : {}),
    } satisfies Body<"reviewCaseDocument">,
  }),
};

export const binding: PageBinding = {
  recordName: (one: Item | Case) => one.trackingCode ?? "",
  views: { list, detail },
  actions: {
    // A case somebody filed without an account has nobody to open.
    "open-the-applicant-s-account": {
      href: ({ ownerUserId }: Case, _page, { person }) =>
        ownerUserId ? person(ownerUserId) : null,
    },
    unassign: {
      when: (one: Case) => Boolean(one.id && one.assignedToId),
      request: () => ({ body: { assigneeId: null } satisfies Body<"assignCase"> }),
    },
    "open-the-file": {},
    approve: {
      when: (one: Document) => one.status !== "approved",
      request: (one: Document, page) => ({
        params: { id: page.id ?? "", docId: one.id },
        body: { status: "approved" } satisfies Body<"reviewCaseDocument">,
      }),
    },
    "reject-with-a-note": { when: (one: Document) => one.status !== "rejected" },
  },
  dialogs: {
    assign,
    status,
    review,
    download: {
      kind: "confirm",
      request: (one: Document, page) => ({ params: { id: page.id ?? "", docId: one.id } }),
    },
  },
};
