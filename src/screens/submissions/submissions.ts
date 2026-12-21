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

/** Who sent it, as the sender gave it. */
export const nameOf = ({ contactName, contactEmail }: Lead) =>
  contactName?.trim() || contactEmail || "";
