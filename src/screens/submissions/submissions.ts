import { exportFormSubmissions } from "@/lib/api/generated/quarkino-operations";
import type { Operation } from "@/lib/api/operations";
import type { Answer, Row } from "@/lib/api/shapes";

/** A lead as the list reads it. */
export type Listed = Row<"listSubmissions", "submissions">;
/** A lead as its own page reads it. */
export type Submission = NonNullable<Answer<"getSubmission">["submission"]>;
export type Reply = NonNullable<Submission["replies"]>[number];
export type Answered = NonNullable<Submission["values"]>[number];

/** Either one: the dialogs and row actions are opened from both. */
export type Lead = Listed | Submission;

export const STATUSES = ["NEW", "IN_PROGRESS", "CLOSED", "ARCHIVED"] as const;
export type Status = (typeof STATUSES)[number];

/** Who sent it, as the sender gave it: some give no more than a phone number. */
export const nameOf = ({ contactName, contactEmail, contactPhone }: Lead) =>
  contactName?.trim() || contactEmail || contactPhone || "";

/** The replies, newest first. */
export const repliesOf = ({ replies = [] }: Submission): Reply[] =>
  [...replies].sort((a, b) => String(b.createdAt ?? "").localeCompare(String(a.createdAt ?? "")));

/**
 * The right that puts people in a file of leads, which nothing else covers: core
 * leaves their columns out without it.
 */
export const TAKES_PEOPLE_OUT = {
  ...exportFormSubmissions,
  access: { kind: "permission", permission: "submissions.personal.export" },
} as const satisfies Operation;

type Form = Row<"listForms", "forms">;

/** A form to pick, under its title, by what the request asks for it. */
export const formName = (value: (form: Form) => string) => (form: Form) =>
  form.id && form.slug && form.title ? { value: value(form), label: form.title } : null;
