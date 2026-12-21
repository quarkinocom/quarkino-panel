import {
  exportFormSubmissions,
  getSubmission,
  listForms,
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

/** Invented: nothing here is anybody's. */
const seed = (): Submission[] => [
  lead("lead_new", "Sample Sender", {
    contactPhone: "+10000000000",
    values: [
      { key: "kind", label: "Kind of request", type: "SELECT", value: "Wholesale order" },
      { key: "copies", label: "Copies", type: "NUMBER", value: 3 },
      { key: "later", label: "Call me", type: "CHECKBOX", value: true },
      { key: "file", label: "Drawing", type: "FILE", value: "asset_one" },
    ],
  }),
  lead("lead_open", null, {
    status: "IN_PROGRESS",
    isRead: true,
    user: { id: "u_1", displayName: "Registered Person", avatarUrl: null, deleted: false },
    userId: "u_1",
    replies: [
      reply("r_1", "Thank you, we will call.", "delivered"),
      reply("r_2", "A second note.", "failed"),
    ],
  }),
  lead("lead_done", "Old Sender", { status: "CLOSED", isRead: true, formTitle: "Contact us" }),
];

const listed = (all: Submission[]) =>
  all.map(
    ({ values: _values, replies, user: _user, userId: _userId, contactPhone: _p, ...row }) => ({
      ...row,
      replyCount: replies?.length ?? 0,
    }),
  );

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
      listForms,
      (request) =>
        paged(
          "forms",
          [
            { id: "form_quote", slug: "quote", title: "Request a quote", status: "PUBLISHED" },
            { id: "form_contact", slug: "contact", title: "Contact us", status: "PUBLISHED" },
          ],
          request,
        ),
    ],
        }),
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
