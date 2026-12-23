import { formatDateTime } from "@/lib/format";
import type { Answer, Row } from "@/lib/api/shapes";
import type { FormValues } from "@/lib/forms/types";
import type { Chip, Reading } from "@/lib/pages/binding";

export type Listed = Row<"listBroadcasts", "broadcasts">;
export type Broadcast = NonNullable<Answer<"getBroadcast">["broadcast"]>;
export type Audience = Row<"listBroadcasts", "availableAudiences">;
type Standing = Pick<Listed, "status">;
type Content = Listed["content"];

export const isDraft = ({ status }: Standing) => status === "DRAFT";
/** What can still be stopped: a draft has nothing to stop and a finished one is over. */
export const isUnderway = ({ status }: Standing) => status === "QUEUED" || status === "SENDING";

export function statusChip({ status }: Standing, { words }: Reading): Chip {
  switch (status) {
    case "DRAFT":
      return { label: words("draft"), tone: "neutral" };
    case "QUEUED":
      return { label: words("queued"), tone: "info" };
    case "SENDING":
      return { label: words("sending"), tone: "info" };
    case "SENT":
      return { label: words("sent"), tone: "success" };
    case "CANCELLED":
      return { label: words("cancelled"), tone: "warning" };
    default:
      return { label: words("failed"), tone: "danger" };
  }
}

export const classChip = ({ class: kind }: Pick<Listed, "class">, { words }: Reading): Chip =>
  kind === "marketing"
    ? { label: words("marketing"), tone: "warning" }
    : { label: words("service"), tone: "neutral" };

/** The audiences core ships, which the panel names in the operator's language. */
const AUDIENCES = new Set(["all_users", "with_identity"]);
/** The channel kinds core has, which the panel names in the operator's language. */
const KINDS = new Set(["email", "sms", "inbox", "push", "chat"]);

/** An audience by its key: one the panel knows in its words, any other in core's. */
export const audienceName = (
  { key, label }: { key: string; label?: string | null },
  words: Reading["words"],
) => (AUDIENCES.has(key) ? words(`audience.${key}`) : label || key);

/** A channel's kind as a person names it. */
export const kindName = (kind: string, words: Reading["words"]) =>
  KINDS.has(kind) ? words(`kind.${kind}`) : kind;

/** The audience as a person names it, and that it can no longer be sent where it is gone. */
export function audienceText({ audience }: Pick<Listed, "audience">, { words }: Reading): string {
  const name = audienceName(audience, words);
  return audience.available ? name : words("unavailable", { label: name });
}

export const localesOf = ({ content }: Pick<Listed, "content">): string[] =>
  Object.keys(content ?? {});

/** The form's two translated boxes, from what each locale was saved with. */
export function contentValues(content: Content | undefined): FormValues {
  const subject: Record<string, string> = {};
  const text: Record<string, string> = {};
  for (const [locale, one] of Object.entries(content ?? {})) {
    if (one.subject) subject[locale] = one.subject;
    text[locale] = one.text;
  }
  return { subject, text };
}

const words = (value: unknown): Record<string, string> =>
  value && typeof value === "object" ? (value as Record<string, string>) : {};

/**
 * The content a form says: a locale with no message is left out, and one with
 * a subject and no message is left for the server to ask about.
 */
export function contentOf(values: FormValues): NonNullable<Content> {
  const subject = words(values.subject);
  const text = words(values.text);
  const content: NonNullable<Content> = {};
  for (const locale of Object.keys(text)) {
    const said = text[locale]!.trim();
    if (!said) continue;
    const title = (subject[locale] ?? "").trim();
    content[locale] = { text: said, ...(title ? { subject: title } : {}) };
  }
  return content;
}

export const scheduleOf = (value: unknown) => (typeof value === "string" && value ? value : null);

/** When a send starts, in the words the confirmation uses. */
export const startText = (
  { scheduledAt }: Pick<Listed, "scheduledAt">,
  { words, locale }: Reading,
) => (scheduledAt ? formatDateTime(scheduledAt, { locale }) : words("at-once"));
