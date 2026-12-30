import {
  listBulkActions,
  listLabels,
  listPendingCaseDocuments,
  runBulkAction,
} from "@/lib/api/generated/quarkino-operations";
import type { Row } from "@/lib/api/shapes";
import type {
  BulkAskBinding,
  FormDialogBinding,
  ListBinding,
  PageBinding,
} from "@/lib/pages/binding";

import { decision, documentChip, reviewFields } from "../cases/documents";
import { DownloadDialog } from "../cases/DownloadDialog";
import { savedViewsFor } from "../saved-views";

type Document = Row<"listPendingCaseDocuments", "items">;

const note: readonly BulkAskBinding[] = [
  { key: "note", label: "bulk-note", kind: "text", optional: true },
];

/** A document whose case is gone has nowhere to be read or decided through. */
const onCase = ({ caseId }: Document) => Boolean(caseId);

const list: ListBinding<Document> = {
  kind: "list",
  operation: listPendingCaseDocuments,
  rowId: ({ id }) => id,
  rowName: ({ type }) => type,
  opens: onCase,
  counts: [{ words: "count-pending" }],
  // Core answers what waits unless it is asked for something else, so the first tab is that.
  savedViews: {
    ...savedViewsFor("case_documents", listPendingCaseDocuments.list),
    everything: "tab-pending",
    presets: {
      operation: listPendingCaseDocuments,
      items: [
        { id: "rejected", label: "tab-rejected", filters: () => ({ status: "rejected" }) },
        { id: "approved", label: "tab-approved", filters: () => ({ status: "approved" }) },
        { id: "any", label: "tab-any", filters: () => ({ status: "any" }) },
      ],
    },
  },
  filters: {
    "document-label": {
      key: "label",
      choices: {
        operation: listLabels,
        query: () => ({ filters: { ownerType: "case_documents" } }),
        choice: (label: Row<"listLabels", "labels">) => ({
          value: label.key,
          label: label.displayName ?? label.name,
        }),
      },
    },
  },
  columns: {
    // The applicant's own words for it, with no file name or size: it is told apart by its time.
    doc: { value: ({ type }) => type },
    case: { value: ({ trackingCode }) => trackingCode },
    owner: { value: ({ ownerEmail }) => ownerEmail },
    st: { value: ({ status }, reading) => documentChip(status, reading) },
    at: { value: ({ createdAt }) => createdAt },
  },
  bulk: {
    operation: runBulkAction,
    offered: listBulkActions,
    params: { resource: "case_documents" },
    acts: { approve: "approve", reject: "reject" },
    most: 200,
    subject: "documents",
    rehearses: true,
    asks: { approve: note, reject: note },
  },
};

const review: FormDialogBinding<Document> = {
  kind: "form",
  fields: reviewFields,
  values: ({ trackingCode }, { words }) => ({ code: trackingCode ?? words("no-case") }),
  initial: () => ({ status: "approved" }),
  request: ({ status, note: said }, _page, { id, caseId }) => ({
    params: { id: caseId ?? "", docId: id },
    body: decision(status, said),
  }),
};

export const binding: PageBinding = {
  views: { list },
  actions: {
    "upload-policies": { href: () => "/system/upload-policies" },
    "open-the-file": { when: onCase },
    approve: {
      when: (one: Document) => onCase(one) && one.status !== "approved",
      request: ({ id, caseId }: Document) => ({
        params: { id: caseId ?? "", docId: id },
        body: decision("approved"),
      }),
    },
    "reject-with-a-note": { when: (one: Document) => onCase(one) && one.status !== "rejected" },
    "open-the-case": {
      href: ({ caseId }: Document) => (caseId ? `/engagement/cases/${caseId}` : null),
    },
  },
  dialogs: {
    review,
    download: { kind: "custom", Component: DownloadDialog },
    // The same dialog once core could not record the opening: it asks for a new ticket.
    docNotRecorded: { kind: "custom", Component: DownloadDialog },
  },
};
