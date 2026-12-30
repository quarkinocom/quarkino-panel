import type { Body } from "@/lib/api/shapes";
import type { Chip, FieldBindings, Reading } from "@/lib/pages/binding";

export const documentChip = (status: string, { words }: Reading): Chip =>
  status === "approved"
    ? { label: words("doc-approved"), tone: "success" }
    : status === "rejected"
      ? { label: words("doc-rejected"), tone: "danger" }
      : status === "pending"
        ? { label: words("doc-pending"), tone: "warning" }
        : { label: status, tone: "neutral" };

const text = (value: unknown): string => (typeof value === "string" ? value.trim() : "");

/** The decision on one document, wherever it is taken: on its case or in the queue. */
export const reviewFields: FieldBindings = {
  status: { name: "status", values: { approve: "approved", reject: "rejected" } },
  note: { name: "note", rules: { maxLength: 2000 }, required: false },
};

export const decision = (status: unknown, note?: unknown) =>
  ({
    status: status as Body<"reviewCaseDocument">["status"],
    ...(text(note) ? { note: text(note) } : {}),
  }) satisfies Body<"reviewCaseDocument">;
