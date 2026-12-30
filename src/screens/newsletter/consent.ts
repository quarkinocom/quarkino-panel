import type { Row } from "@/lib/api/shapes";
import type { Chip, FieldChoice, Reading } from "@/lib/pages/binding";

export type Subscriber = Row<"listNewsletterSubscribers", "subscribers">;
export type Account = NonNullable<Subscriber["user"]>;

/** What the contract says a subscriber's consent can be. */
export const CONSENTS = ["SUBSCRIBED", "PENDING", "UNSUBSCRIBED"] as const;
/** Where an address can have come from. */
export const SOURCES = ["FOOTER", "CHECKOUT", "REGISTRATION", "ADMIN", "JOURNAL"] as const;

/** A consent the answer left out is drawn as nothing, not as a guess. */
export const consentChip = (status: string | undefined, { words }: Reading): Chip | null =>
  status === undefined
    ? null
    : status === "SUBSCRIBED"
      ? { label: words("subscribed"), tone: "success" }
      : status === "PENDING"
        ? { label: words("pending"), tone: "warning" }
        : { label: words("unsubscribed"), tone: "danger" };

export const sourceChip = (source: string | undefined, { words }: Reading): Chip | null =>
  source === undefined
    ? null
    : {
        label: SOURCES.some((one) => one === source) ? words(source.toLowerCase()) : source,
        tone: "neutral",
      };

export const consentOptions = ({ words }: Reading): FieldChoice[] =>
  CONSENTS.map((value) => ({ value, label: words(value.toLowerCase()) }));

export const sourceOptions = ({ words }: Reading): FieldChoice[] =>
  SOURCES.map((value) => ({ value, label: words(value.toLowerCase()) }));

/** The account's name, or nothing for an address nobody signed up with. */
export const accountName = (subscriber: Pick<Subscriber, "user">, { words }: Reading) =>
  subscriber.user
    ? subscriber.user.deleted
      ? words("erased-account")
      : subscriber.user.displayName
    : null;

/** The time the person confirmed or, once they left, the time they left. */
export const proofAt = ({ confirmedAt, unsubscribedAt }: Subscriber) =>
  unsubscribedAt ?? confirmedAt ?? null;

/** Pending ones too: whoever has not left can ask to. */
export const mayLeave = ({ id, consentStatus }: Subscriber) =>
  Boolean(id) && consentStatus !== "UNSUBSCRIBED";
