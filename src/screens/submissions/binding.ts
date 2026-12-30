import {
  getSubmission,
  listBulkActions,
  listForms,
  listSubmissions,
  runBulkAction,
} from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body, Row } from "@/lib/api/shapes";
import { formatDateTime, metaLine } from "@/lib/format";
import type {
  ActionBinding,
  Chip,
  ChoiceSource,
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
import { FormAnswers } from "./FormAnswers";
import {
  nameOf,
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

type Form = Row<"listForms", "forms">;

/** The forms, for the filter that names one and for the export that asks for one. */
const forms = (value: (form: Form) => string): ChoiceSource => ({
  operation: listForms,
  choice: (form: Form) =>
    form.id && form.slug && form.title ? { value: value(form), label: form.title } : null,
});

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
        subtitle: lead.contactName?.trim() ? lead.contactEmail : null,
      }),
    },
    form: { value: ({ formTitle }) => formTitle },
    status: { value: status, sort: "status" },
    read: { value: read },
    replies: { value: ({ replyCount }) => replyCount },
    at: { value: ({ createdAt }) => createdAt, sort: "createdAt" },
  },
  filters: {
    status: { key: "status", options: statuses },
    form: { key: "formSlug", choices: forms(({ slug }) => slug ?? "") },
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

const repliesOf = ({ submission }: Answer<"getSubmission">) =>
  [...(submission?.replies ?? [])].sort((a, b) =>
    String(b.createdAt ?? "").localeCompare(String(a.createdAt ?? "")),
  );

const sent: Pick<TimelineBlockBinding<Reply>, "operation" | "pick" | "rowId" | "rowName"> = {
  operation: getSubmission,
  pick: repliesOf,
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
  chips: (lead, reading) => [status(lead, reading), read(lead, reading)],
  blocks: {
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
        "contact-email": { value: ({ contactEmail }: Submission) => contactEmail },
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

const reply: FormDialogBinding<Lead> = {
  kind: "form",
  fields: {
    to: { name: "to" },
    body: { name: "body", rules: { minLength: 1, maxLength: 5000 } },
  },
  initial: ({ contactEmail }) => ({ to: contactEmail ?? "", body: "" }),
  request: ({ body }, _page, { id }) => ({
    params: { id: id ?? "" },
    body: { body: String(body ?? "").trim() } satisfies Body<"replyToSubmission">,
  }),
};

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

const exportLeads: FormDialogBinding<Lead> = {
  kind: "form",
  fields: { form: { name: "form", choices: forms(({ id }) => id ?? "") } },
  request: ({ form }) => ({ params: { id: String(form ?? "") } }),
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
    "mark-as-read": marking(true),
    "mark-as-unread": marking(false),
    close: { when: ({ status }: Lead) => status !== "CLOSED", ...setting("CLOSED") },
    archive: { when: ({ status }: Lead) => status !== "ARCHIVED", ...setting("ARCHIVED") },
  },
  dialogs: { reply, status: change, export: exportLeads },
};
