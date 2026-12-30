import {
  downloadSubmissionFile,
  exportFormSubmissions,
  getSubmission,
  listSubmissions,
  markSubmissionRead,
  replyToSubmission,
  updateSubmissionStatus,
} from "../generated/quarkino-operations.ts";
import type { Answer } from "../shapes.ts";
import { file, ok, paged, refuse, type FixtureAnswer } from "./screen-answers.ts";

type Submission = NonNullable<Answer<"getSubmission">["submission"]>;
type Reply = NonNullable<Submission["replies"]>[number];

const lead = (id: string, name: string | null, more: Partial<Submission> = {}): Submission => ({
  id,
  formSlug: "quote",
  formTitle: "Request a quote",
  contactName: name,
  contactEmail: `${id}@example.test`,
  contactPhone: null,
  status: "NEW",
  isRead: false,
  createdAt: "2026-12-18T16:20:00.000Z",
  user: null,
  userId: null,
  values: [{ key: "message", label: "Message", type: "TEXTAREA", value: "Two hundred pans." }],
  replies: [],
  ...more,
});

const reply = (id: string, body: string, deliveryState: Reply["deliveryState"]): Reply => ({
  id,
  body,
  adminEmail: "admin@example.test",
  createdAt: "2026-12-18T17:05:00.000Z",
  queuedAt: "2026-12-18T17:05:00.000Z",
  deliveredAt: deliveryState === "delivered" ? "2026-12-18T17:06:00.000Z" : null,
  deliveryError: deliveryState === "failed" ? "Mailbox full" : null,
  deliveryState,
});

type Sent = NonNullable<Submission["values"]>[number];
type Verdict = NonNullable<NonNullable<NonNullable<Sent["file"]>["scan"]>["status"]>;

const sentFile = (
  key: string,
  label: string,
  assetId: string,
  name: string,
  status: Verdict,
): Sent => ({
  key,
  label,
  type: "FILE",
  value: assetId,
  file: {
    assetId,
    name,
    mimeType: "application/octet-stream",
    sizeBytes: 1_258_291,
    downloadUrl: `/api/v1/admin/submissions/lead_new/files/${assetId}`,
    scan: {
      status,
      scannedAt: status === "PENDING" ? null : "2026-12-18T16:21:00.000Z",
      detail: status === "INFECTED" ? "Eicar-Signature" : null,
    },
  },
});

/** Invented: nothing here is anybody's. */
const seed = (): Submission[] => [
  lead("lead_new", "Sample Sender", {
    contactPhone: "+10000000000",
    values: [
      { key: "kind", label: "Kind of request", type: "SELECT", value: "Wholesale order" },
      { key: "copies", label: "Copies", type: "NUMBER", value: 3 },
      { key: "later", label: "Call me", type: "CHECKBOX", value: true },
      sentFile("file", "Drawing", "asset_one", "drawing.pdf", "CLEAN"),
      sentFile("plan", "Site plan", "asset_two", "site-plan.png", "PENDING"),
      sentFile("prices", "Price list", "asset_three", "prices.xlsx", "INFECTED"),
      { key: "photo", label: "Photo", type: "FILE", value: "asset_gone", file: null },
    ],
  }),
  lead("lead_open", null, {
    status: "IN_PROGRESS",
    isRead: true,
    user: { id: "u_1", displayName: "Registered Person", avatarUrl: null, deleted: false },
    userId: "u_1",
    replies: [
      reply("r_1", "Thank you, we will call.", "delivered"),
      { ...reply("r_2", "A second note.", "failed"), createdAt: "2026-12-18T17:20:00.000Z" },
    ],
  }),
  lead("lead_phone", null, {
    contactEmail: null,
    contactPhone: "+10000000001",
    isRead: true,
    formSlug: "contact",
    formTitle: "Contact us",
  }),
  lead("lead_done", "Old Sender", {
    status: "CLOSED",
    isRead: true,
    formSlug: "contact",
    formTitle: "Contact us",
  }),
];

const listed = (all: Submission[]) =>
  all.map(({ values: _values, replies, user: _user, userId: _userId, ...row }) => ({
    ...row,
    replyCount: replies?.length ?? 0,
  }));

export function submissionAnswers(): FixtureAnswer[] {
  let all = seed();
  let made = 0;
  const missing = () => refuse(404, "NOT_FOUND", "submissions.not_found", "There is no such lead.");
  const find = (id: string | undefined) => all.find((one) => one.id === id);
  const keep = (next: Submission) => {
    all = all.map((one) => (one.id === next.id ? next : one));
    return ok({ submission: next });
  };

  return [
    [
      listSubmissions,
      (request) => {
        const { status, isRead, formSlug } = request.query;
        const rows = listed(all).filter(
          (row) =>
            (!status || row.status === status) &&
            (!formSlug || row.formSlug === formSlug) &&
            (!isRead || String(row.isRead) === isRead),
        );
        return paged("submissions", rows, request);
      },
    ],
    [
      exportFormSubmissions,
      ({ params }) =>
        params.id === "form_quote" || params.id === "form_contact"
          ? file(
              "leads.csv",
              ["email,status", ...all.map((one) => `${one.contactEmail},${one.status}`)].join("\n"),
            )
          : missing(),
    ],
    [
      getSubmission,
      ({ params }) => {
        const found = find(params.id);
        return found ? ok({ submission: found }) : missing();
      },
    ],
    [
      downloadSubmissionFile,
      ({ params }) => {
        const sent = find(params.id)?.values?.find(({ file }) => file?.assetId === params.assetId);
        return sent?.file?.scan?.status === "CLEAN"
          ? file(sent.file.name ?? "file", "A made-up file.", "application/octet-stream")
          : refuse(404, "NOT_FOUND", "form.submission_file_not_found", "There is no such file.");
      },
    ],
    [
      markSubmissionRead,
      ({ params, body }) => {
        const found = find(params.id);
        return found ? keep({ ...found, isRead: body.isRead === true }) : missing();
      },
    ],
    [
      updateSubmissionStatus,
      ({ params, body }) => {
        const found = find(params.id);
        return found ? keep({ ...found, status: body.status as Submission["status"] }) : missing();
      },
    ],
    [
      replyToSubmission,
      ({ params, body }) => {
        const found = find(params.id);
        if (!found) return missing();
        if (!found.contactEmail) {
          return refuse(409, "CONFLICT", "form.reply_needs_an_email", "The sender gave no email.");
        }
        made += 1;
        const next = keep({
          ...found,
          replies: [...(found.replies ?? []), reply(`r_new_${made}`, String(body.body), "queued")],
        });
        return { ...next, status: 201 };
      },
    ],
  ];
}
