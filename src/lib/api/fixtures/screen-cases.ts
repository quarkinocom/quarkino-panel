import {
  assignCase,
  downloadCaseDocument,
  getCase,
  listCases,
  listContentTypes,
  reviewCaseDocument,
  updateCaseStatus,
} from "../generated/quarkino-operations.ts";
import type { Answer } from "../shapes.ts";
import { file, ok, paged, refuse, type FixtureAnswer } from "./screen-answers.ts";

type Document = NonNullable<Answer<"getCase">["documents"]>[number];
/** What the fixtures keep: the case, with the lists the contract allows to be missing always there. */
type Case = Answer<"getCase"> & { documents: Document[]; statuses: string[] };
type Item = Answer<"listCases">["items"][number];

const STATUSES = [
  "draft",
  "submitted",
  "in_review",
  "needs_info",
  "approved",
  "rejected",
  "closed",
];

const TYPES = [
  { id: "ct_application", key: "application", name: "Application" },
  { id: "ct_complaint", key: "complaint", name: "Complaint" },
].map((type) => ({
  ...type,
  description: null,
  isActive: true,
  isRoutable: true,
  kind: "COLLECTION" as const,
}));

const AMIR = { id: "usr_amir", displayName: "Amir Kazemi", avatarUrl: null, deleted: false };

const doc = (id: string, type: string, status: string, reviewerNote: string | null): Document => ({
  id,
  type,
  status,
  reviewerNote,
  reviewedAt: status === "pending" ? null : "2026-12-19T10:00:00.000Z",
  createdAt: "2026-12-16T09:00:00.000Z",
});

/** Invented cases and invented applicants. */
const seed = (): Case[] => [
  {
    id: "case_1",
    trackingCode: "CASE-9HB4ZQ2N",
    contentTypeId: "ct_application",
    typeKey: "application",
    entryId: "entry_1",
    entryTitle: "Scholarship programme",
    ownerEmail: "maryam@example.com",
    status: "needs_info",
    statuses: STATUSES,
    editableByCustomer: true,
    assignedToId: AMIR.id,
    assignee: AMIR,
    assigneeEmail: "amir@example.com",
    submittedAt: "2026-12-16T09:00:00.000Z",
    createdAt: "2026-12-15T09:00:00.000Z",
    updatedAt: "2026-12-19T10:00:00.000Z",
    documents: [
      doc("doc_1", "Identity", "pending", null),
      doc("doc_2", "Certificate", "approved", null),
      doc("doc_3", "Bank statement", "rejected", "The second page is missing"),
    ],
    timeline: [
      {
        type: "status_changed",
        at: "2026-12-19T10:00:00.000Z",
        actorId: AMIR.id,
        actor: AMIR,
        fromStatus: "in_review",
        toStatus: "needs_info",
        note: "Please send your address abroad",
      },
      {
        type: "submitted",
        at: "2026-12-16T09:00:00.000Z",
        actorId: null,
        actor: null,
        fromStatus: "draft",
        toStatus: "submitted",
        note: null,
      },
    ],
  },
  {
    id: "case_2",
    trackingCode: "CASE-7KQ2MXRA",
    contentTypeId: "ct_complaint",
    typeKey: "complaint",
    entryId: null,
    entryTitle: null,
    ownerEmail: "negar@example.com",
    status: "submitted",
    statuses: STATUSES,
    editableByCustomer: false,
    assignedToId: null,
    assignee: null,
    assigneeEmail: null,
    submittedAt: "2026-12-20T07:00:00.000Z",
    createdAt: "2026-12-20T06:00:00.000Z",
    updatedAt: "2026-12-20T07:00:00.000Z",
    data: {},
    documents: [],
    timeline: [],
  },
];

const row = (one: Case): Item => ({
  id: one.id,
  trackingCode: one.trackingCode,
  contentTypeId: one.contentTypeId,
  typeKey: one.typeKey,
  entryId: one.entryId,
  entryTitle: one.entryTitle,
  ownerEmail: one.ownerEmail,
  status: one.status,
  assignedToId: one.assignedToId,
  assignee: one.assignee,
  assigneeEmail: one.assigneeEmail,
  submittedAt: one.submittedAt,
  createdAt: one.createdAt,
  updatedAt: one.updatedAt,
});

/** What a write answers: the case without what only a read carries. */
const written = (one: Case) => ({
  id: one.id,
  trackingCode: one.trackingCode,
  contentTypeId: one.contentTypeId,
  entryId: one.entryId,
  status: one.status,
  assignedToId: one.assignedToId,
  assignee: one.assignee,
  submittedAt: one.submittedAt,
  createdAt: one.createdAt,
  updatedAt: one.updatedAt,
});

export function caseAnswers(): FixtureAnswer[] {
  let cases = seed();
  const missing = () => refuse(404, "NOT_FOUND", "cases.not_found", "There is no such case.");
  const find = (id: string | undefined) => cases.find((one) => one.id === id);
  const keep = (next: Case): Case => {
    cases = cases.map((one) => (one.id === next.id ? next : one));
    return next;
  };

  return [
    [listContentTypes, (request) => paged("contentTypes", TYPES, request)],
    [
      listCases,
      (request) => {
        const type = request.query.contentTypeId;
        return paged(
          "items",
          cases.filter((one) => !type || one.contentTypeId === type).map(row),
          request,
        );
      },
    ],
    [
      getCase,
      ({ params }) => {
        const found = find(params.id);
        return found ? ok(found) : missing();
      },
    ],
    [
      assignCase,
      ({ params, body }) => {
        const found = find(params.id);
        if (!found) return missing();
        const id = (body.assigneeId as string | null) ?? null;
        const next = keep({
          ...found,
          assignedToId: id,
          assignee: id ? { ...AMIR, id, displayName: "Sara Mohammadi" } : null,
        });
        return ok(written(next));
      },
    ],
    [
      updateCaseStatus,
      ({ params, body }) => {
        const found = find(params.id);
        if (!found) return missing();
        const status = String(body.status);
        if (status === found.status || !found.statuses.includes(status)) {
          return refuse(
            409,
            "CONFLICT",
            "case.invalid_transition",
            "The case cannot move to that status from here.",
          );
        }
        return ok(written(keep({ ...found, status })));
      },
    ],
    [
      reviewCaseDocument,
      ({ params, body }) => {
        const found = find(params.id);
        const target = found?.documents.find((one) => one.id === params.docId);
        if (!found || !target) return missing();
        const reviewed: Document = {
          ...target,
          status: String(body.status),
          reviewerNote: (body.note as string | undefined) ?? null,
          reviewedAt: "2026-12-20T08:00:00.000Z",
        };
        keep({
          ...found,
          documents: found.documents.map((one) => (one.id === reviewed.id ? reviewed : one)),
        });
        return ok(reviewed);
      },
    ],
    [
      downloadCaseDocument,
      ({ params }) => {
        const target = find(params.id)?.documents.find((one) => one.id === params.docId);
        return target ? file(`${target.type}.txt`, "A made-up document.", "text/plain") : missing();
      },
    ],
  ];
}
