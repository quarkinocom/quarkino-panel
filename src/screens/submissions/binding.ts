import {
  getSubmission,
  listBulkActions,
  listForms,
  listLabels,
  listSubmissions,
  runBulkAction,
} from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body, Row } from "@/lib/api/shapes";
import { formatDateTime, metaLine } from "@/lib/format";
import type {
  ActionBinding,
  Chip,
  FormDialogBinding,
  ListBinding,
  PageBinding,
  Reading,
  RecordBinding,
  RecordSource,
  TableBlockBinding,
  TimelineBlockBinding,
} from "@/lib/pages/binding";

import { OnePerson } from "../people/OnePerson";
import { savedViewsFor } from "../saved-views";
import { ExportDialog } from "./ExportDialog";
import { FormAnswers } from "./FormAnswers";
import { ReplyDialog } from "./ReplyDialog";
import { SenderFiles } from "./SenderFiles";
import {
  formName,
  nameOf,
  repliesOf,
  type Lead,
  type Listed,
  type Reply,
  type Status,
  type Submission,
} from "./submissions";

const source: RecordSource<Submission> = {
  operation: getSubmission,
  pick: (answer: Answer<"getSubmission">) => answer.submission,
};

const byPhone = ({ contactEmail, contactPhone }: Lead) => !contactEmail && Boolean(contactPhone);

const called = (lead: Lead, { words }: Reading) => nameOf(lead) || words("no-name");

const status = ({ status }: Lead, { words }: Reading): Chip => {
  switch (status) {
    case "IN_PROGRESS":
      return { label: words("in-progress"), tone: "warning" };
    case "CLOSED":
      return { label: words("closed"), tone: "success" };
    case "ARCHIVED":
      return { label: words("archived"), tone: "neutral" };
    default:
      return { label: words("new"), tone: "info" };
  }
};

/** The four a lead can be in, as the contract lists them. */
const statuses = ({ words }: Reading) => [
  { value: "NEW", label: words("new") },
  { value: "IN_PROGRESS", label: words("in-progress") },
  { value: "CLOSED", label: words("closed") },
  { value: "ARCHIVED", label: words("archived") },
];

const read = ({ isRead }: Lead, { words }: Reading): Chip =>
  isRead ? { label: words("read"), tone: "neutral" } : { label: words("unread"), tone: "progress" };

/** A reply's delivery, where the backend has said anything about it. */
const delivery = ({ deliveryState }: Reply, { words }: Reading): Chip | null => {
  switch (deliveryState) {
    case "queued":
      return { label: words("queued"), tone: "progress" };
    case "delivered":
      return { label: words("delivered"), tone: "success" };
    case "failed":
      return { label: words("failed"), tone: "danger" };
    default:
      return null;
  }
};

const list: ListBinding<Listed> = {
  kind: "list",
  operation: listSubmissions,
  Above: OnePerson,
  rowId: ({ id = "" }) => id,
  rowName: called,
  rowParams: ({ id = "" }) => ({ id }),
  counts: [{ words: "count-total" }, { words: "count-unread", filters: { isRead: false } }],
  columns: {
    who: {
      value: (lead, reading) => ({
        title: called(lead, reading),
        subtitle: lead.contactName?.trim() ? (lead.contactEmail ?? lead.contactPhone) : null,
      }),
    },
    form: { value: ({ formTitle }) => formTitle },
    status: { value: status, sort: "status" },
    read: { value: read },
    replies: { value: ({ replyCount }) => replyCount },
    at: { value: ({ createdAt }) => createdAt, sort: "createdAt" },
  },
  savedViews: {
    ...savedViewsFor("submissions", listSubmissions.list),
    presets: {
      operation: listSubmissions,
      items: [
        { id: "unread", label: "unread", filters: () => ({ isRead: "false" }) },
        { id: "new", label: "new", filters: () => ({ status: "NEW" }) },
        { id: "in-progress", label: "in-progress", filters: () => ({ status: "IN_PROGRESS" }) },
        { id: "closed", label: "closed", filters: () => ({ status: "CLOSED" }) },
      ],
    },
  },
  filters: {
    status: { key: "status", options: statuses },
    form: {
      key: "formSlug",
      choices: { operation: listForms, choice: formName(({ slug }) => slug ?? "") },
    },
    // Nobody is given a lead, so a team marks whose it is with a label.
    label: {
      key: "label",
      choices: {
        operation: listLabels,
        query: () => ({ filters: { ownerType: "submissions" } }),
        choice: (label: Row<"listLabels", "labels">) => ({
          value: label.key,
          label: label.displayName ?? label.name,
        }),
      },
    },
    received: { key: "created", range: true },
    read: {
      key: "isRead",
      options: ({ words }) => [
        { value: "false", label: words("unread") },
        { value: "true", label: words("read") },
      ],
    },
  },
  bulk: {
    operation: runBulkAction,
    offered: listBulkActions,
    params: { resource: "submissions" },
    acts: { "mark-read": "mark_read", "mark-unread": "mark_unread", "set-status": "set_status" },
    most: 200,
    subject: "leads",
    asks: { "set-status": [{ key: "status", label: "bulk-status", options: statuses }] },
  },
};

const sent: Pick<TimelineBlockBinding<Reply>, "operation" | "pick" | "rowId" | "rowName"> = {
  operation: getSubmission,
  pick: ({ submission }: Answer<"getSubmission">) => (submission ? repliesOf(submission) : []),
  rowId: ({ id = "" }) => id,
  rowName: ({ body = "" }) => body,
};

const timeline: TimelineBlockBinding<Reply> = {
  kind: "timeline",
  ...sent,
  empty: "no-replies",
  entry: (reply, reading) => ({
    title: reply.body ?? "",
    detail: metaLine(
      [reply.adminEmail, delivery(reply, reading)?.label, reply.deliveryError],
      reading,
    ),
    at: reply.createdAt ?? "",
  }),
};

const replies: TableBlockBinding<Reply> = {
  kind: "table",
  ...sent,
  empty: "no-replies",
  columns: {
    by: { value: ({ adminEmail }, { words }) => adminEmail || words("no-name") },
    body: { value: ({ body }) => body },
    state: { value: (reply, reading) => delivery(reply, reading) },
    at: { value: ({ createdAt }) => createdAt },
  },
};

const detail: RecordBinding<Submission> = {
  kind: "record",
  // Its one table is a part of what the tab says, and not what the tab holds.
  badges: { message: false },
  source,
  title: called,
  subtitle: (lead, { words, locale }) =>
    metaLine(
      [
        lead.formTitle,
        lead.createdAt && words("received", { date: formatDateTime(lead.createdAt, { locale }) }),
      ],
      { locale },
    ),
  chips: (lead, reading) => [
    status(lead, reading),
    read(lead, reading),
    ...(byPhone(lead) ? [{ label: reading.words("phone-only"), tone: "warning" as const }] : []),
  ],
  blocks: {
    // The newest of them: an older one that failed has been answered since.
    callout: {
      kind: "callout",
      when: (lead: Lead) => repliesOf(lead)[0]?.deliveryState === "failed",
    },
    "message.files-the-sender-attached": { kind: "custom", Component: SenderFiles },
    "message.answer-on-this-number": {
      kind: "callout",
      when: byPhone,
      values: ({ contactPhone }: Submission) => ({ phone: contactPhone ?? "" }),
    },
    "message.form-answers": { kind: "custom", Component: FormAnswers },
    "message.replies-sent": timeline,
    "message.sender": {
      kind: "fields",
      rows: {
        account: {
          value: ({ user }: Submission, { words }) => {
            if (!user) return words("no-account");
            return user.deleted ? words("erased-account") : user.displayName;
          },
        },
        "contact-email": {
          value: ({ contactEmail }: Submission) => contactEmail,
          empty: "not-given",
        },
        "contact-phone": { value: ({ contactPhone }: Submission) => contactPhone },
      },
    },
    "replies.replies-and-delivery": replies,
  },
};

const setting = (value: Status) => ({
  request: ({ id }: Lead) => ({
    params: { id: id ?? "" },
    body: { status: value } satisfies Body<"updateSubmissionStatus">,
  }),
});

const marking = (isRead: boolean): ActionBinding<Lead> => ({
  when: (lead) => lead.isRead !== isRead,
  request: ({ id }) => ({
    params: { id: id ?? "" },
    body: { isRead } satisfies Body<"markSubmissionRead">,
  }),
});

const change: FormDialogBinding<Lead> = {
  kind: "form",
  fields: {
    status: {
      name: "status",
      values: {
        new: "NEW",
        "in-progress": "IN_PROGRESS",
        closed: "CLOSED",
        archived: "ARCHIVED",
      },
    },
  },
  initial: ({ status }) => ({ status: status ?? "NEW" }),
  request: ({ status }, _page, { id }) => ({
    params: { id: id ?? "" },
    body: { status: status as Status } satisfies Body<"updateSubmissionStatus">,
  }),
};

export const binding: PageBinding = {
  recordName: nameOf,
  views: { list, detail },
  actions: {
    // A lead sent without signing in has no account to open.
    "open-the-account": {
      href: (lead: Lead, _page, { person }) =>
        "userId" in lead && lead.userId ? person(lead.userId) : null,
    },
    // Core keeps no reply to a lead that gave no email: its number stands in the reply's place.
    "reply-by-email": { when: ({ contactEmail }: Lead) => Boolean(contactEmail) },
    "new-reply": { when: ({ contactEmail }: Lead) => Boolean(contactEmail) },
    "copy-the-phone-number": {
      copies: (lead: Lead) => (byPhone(lead) ? (lead.contactPhone ?? null) : null),
    },
    "mark-as-read": marking(true),
    "mark-as-unread": marking(false),
    close: { when: ({ status }: Lead) => status !== "CLOSED", ...setting("CLOSED") },
    archive: { when: ({ status }: Lead) => status !== "ARCHIVED", ...setting("ARCHIVED") },
  },
  dialogs: {
    reply: { kind: "custom", Component: ReplyDialog },
    status: change,
    export: { kind: "custom", Component: ExportDialog },
  },
};
