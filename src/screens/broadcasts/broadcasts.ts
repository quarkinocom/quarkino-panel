import { formatDateTime } from "@/lib/format";
import type { Answer, Row } from "@/lib/api/shapes";
import type { FormValues } from "@/lib/forms/types";
import type { Chip, Reading } from "@/lib/pages/binding";

export type Listed = Row<"listBroadcasts", "broadcasts">;
export type Broadcast = NonNullable<Answer<"getBroadcast">["broadcast"]>;
/** A broadcast as its own page holds it: with why people were passed over. */
export type Told = Broadcast & Pick<Answer<"getBroadcast">, "skippedByReason">;
export type Audience = Row<"listBroadcasts", "availableAudiences">;
type Standing = Pick<Listed, "status">;
type Content = Listed["content"];

export const isDraft = ({ status }: Standing) => status === "DRAFT";
/** What can still be stopped: one that failed halfway has messages waiting too. */
export const isUnderway = ({ status }: Standing) =>
  status === "QUEUED" || status === "SENDING" || status === "FAILED";
/** Its counts still move: it is going out, or what was written is still being sent. */
export const isCounting = ({ status, counts }: Pick<Listed, "status" | "counts">) =>
  status !== "DRAFT" && !counts.final;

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

/** The audiences core ships. The choices name them in the operator's language; a broadcast does not. */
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

/** A button of the form: its second box holds an address or the data a bot is sent. */
interface ButtonRow {
  text: string;
  target: string;
}
type Sent = NonNullable<Content>[string];
type Buttons = NonNullable<Sent["buttons"]>;

const rowsOf = (buttons: Buttons | undefined): ButtonRow[] =>
  (buttons ?? []).map(({ text, url, data }) => ({ text, target: url ?? data ?? "" }));

const buttonsOf = (value: unknown): Buttons =>
  (Array.isArray(value) ? (value as Partial<ButtonRow>[]) : []).flatMap(({ text, target }) => {
    const label = String(text ?? "").trim();
    const leads = String(target ?? "").trim();
    if (!label && !leads) return [];
    return [{ text: label, ...(/^https?:\/\//i.test(leads) ? { url: leads } : { data: leads }) }];
  });

/** What goes with the text on a chat channel, read from the first language that has it. */
function companyOf(content: Content | undefined) {
  const all = Object.values(content ?? {});
  return {
    buttons: rowsOf(all.find(({ buttons }) => buttons?.length)?.buttons),
    asset: all.find(({ assetId }) => assetId)?.assetId ?? "",
  };
}

/** The form's boxes, from what each locale was saved with. */
export function contentValues(content: Content | undefined): FormValues {
  const subject: Record<string, string> = {};
  const text: Record<string, string> = {};
  for (const [locale, one] of Object.entries(content ?? {})) {
    if (one.subject) subject[locale] = one.subject;
    text[locale] = one.text;
  }
  return { subject, text, ...companyOf(content) };
}

const words = (value: unknown): Record<string, string> =>
  value && typeof value === "object" ? (value as Record<string, string>) : {};

/**
 * The content a form says: a locale with no message is left out, and one with
 * a subject and no message is left for the server to ask about. A subject, and
 * buttons and a file, are sent only to a kind that takes them. The form has one
 * set of buttons and one file for every language, so languages `saved` with
 * their own keep them for as long as the form's are left as they were.
 */
export function contentOf(values: FormValues, saved?: Content): NonNullable<Content> {
  const kind = channelOf(values.channelId).kind;
  const subject = hasSubject(kind) ? words(values.subject) : {};
  const text = words(values.text);
  const buttons = buttonsOf(values.buttons);
  const asset = typeof values.asset === "string" ? values.asset : "";
  const before = companyOf(saved);
  const sameButtons = JSON.stringify(buttons) === JSON.stringify(buttonsOf(before.buttons));
  const content: NonNullable<Content> = {};
  for (const locale of Object.keys(text)) {
    const said = text[locale]!.trim();
    if (!said) continue;
    const title = (subject[locale] ?? "").trim();
    const own = saved?.[locale];
    const under = own && sameButtons ? own.buttons : buttons;
    const file = own && asset === before.asset ? own.assetId : asset;
    content[locale] = {
      text: said,
      ...(title ? { subject: title } : {}),
      ...(kind === "chat" && under?.length ? { buttons: under } : {}),
      ...(kind === "chat" && file ? { assetId: file } : {}),
    };
  }
  return content;
}

/**
 * What the form's channel box holds: the kind goes with the id, because the kind
 * decides which boxes the form has and the form's own values are all they read.
 */
export const channelValue = (kind: string, id: string) => `${kind}:${id}`;

export function channelOf(value: unknown): { kind: string; id: string } {
  const [kind = "", ...id] = String(value ?? "").split(":");
  return { kind, id: id.join(":") };
}

/** Before a channel is chosen the subject is asked for: most kinds have one. */
export const hasSubject = (kind: string) => kind !== "sms" && kind !== "chat";

/** The one audience whose parameter the form can ask for: core lists its values. */
export const WITH_IDENTITY = "with_identity";

export const audienceOf = (values: FormValues, saved?: Broadcast["audience"]) => {
  const key = String(values.audience ?? "");
  if (key === WITH_IDENTITY) return { key, params: { provider: String(values.provider ?? "") } };
  // The parameters an audience was saved with stay while it is the same audience.
  return saved?.key === key ? { key, params: saved.params } : { key };
};

/** Core's reasons, which are English sentences and not keys: by what they open with. */
const SKIPPED: readonly (readonly [RegExp, string])[] = [
  [/^no email address/, "skip.email"],
  [/^no phone/, "skip.phone"],
  [/^recipient has no identity/, "skip.identity"],
  [/^recipient has no registered device/, "skip.device"],
  [/^recipient (switched off|opted out)/, "skip.preference"],
  [/^no marketing consent/, "skip.consent"],
  [/^no unsubscribe link/, "skip.way-out"],
  [/^the broadcast was cancelled/, "skip.cancelled"],
];

const REFUSALS: Readonly<Record<string, string>> = {
  "no template": "refusal.no-template",
  "its template does not render the broadcast's text": "refusal.without-text",
  "its template renders no unsubscribe link": "refusal.without-way-out",
  "render failed": "refusal.render-failed",
};

/** Why nobody would be sent the message; `null` for a reason the panel has no words for. */
export const refusalText = (refusal: string, words: Reading["words"]) =>
  REFUSALS[refusal] ? words(REFUSALS[refusal]) : null;

/** Why somebody was passed over, or what core wrote where the panel has no words for it. */
export function reasonText(reason: string | null, words: Reading["words"]): string {
  if (!reason) return words("skip.unsaid");
  const known = SKIPPED.find(([opens]) => opens.test(reason))?.[1] ?? REFUSALS[reason];
  return known ? words(known) : reason;
}

export const scheduleOf = (value: unknown) => (typeof value === "string" && value ? value : null);

/** When a send starts, in the words the confirmation uses. */
export const startText = (
  { scheduledAt }: Pick<Listed, "scheduledAt">,
  { words, locale }: Reading,
) => (scheduledAt ? formatDateTime(scheduledAt, { locale }) : words("at-once"));
