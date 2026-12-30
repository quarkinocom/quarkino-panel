import type { Answer, Row } from "@/lib/api/shapes";
import {
  currencyName,
  formatDate,
  formatDateTime,
  formatDay,
  majorToMinorUnits,
  minorToMajorUnits,
  minorUnitDigits,
  regionName,
  toLocaleDigits,
} from "@/lib/format";
import type { CellValue, Chip, Reading } from "@/lib/pages/binding";

type Whole = Answer<"getOrder">["order"];
/**
 * An order as its own page reads it, or a draft. A draft's answer holds no money
 * given back and no operator's words on its steps, so here neither is promised.
 */
export type Order = Omit<Whole, "refunds" | "events"> & {
  refunds?: Whole["refunds"];
  events?: (Omit<NonNullable<Whole["events"]>[number], "note"> & { note?: string | null })[];
};
export type ListedOrder = Row<"listOrders", "orders">;
export type OrderLine = Order["lines"][number];
export type ShipTo = NonNullable<Order["shipTo"]>;
export type PaymentLink = Answer<"listOrderPaymentLinks">["links"][number];

/** What the list and the page both know of an order. */
type Common = Pick<
  Order,
  | "orderNumber"
  | "status"
  | "paymentStatus"
  | "currency"
  | "email"
  | "phone"
  | "shipTo"
  | "closedAt"
>;

/**
 * The states every instance starts with, and how they look. An order's state is a
 * key of the owner's own graph, so one that is not here is drawn by its key.
 */
export const KNOWN_STATES = {
  draft: "neutral",
  pending_payment: "warning",
  paid: "info",
  handed_to_courier: "info",
  shipped: "info",
  out_for_delivery: "info",
  delivered: "success",
  cancelled: "danger",
  refunded: "neutral",
} as const satisfies Record<string, Chip["tone"]>;

const PAYMENTS = {
  PENDING: "neutral",
  PARTIALLY_PAID: "warning",
  PAID: "success",
  FAILED: "danger",
  REFUNDED: "neutral",
} as const satisfies Record<string, Chip["tone"]>;

const LINKS = {
  live: "success",
  revoked: "neutral",
  expired: "neutral",
  amount_changed: "warning",
} as const satisfies Record<string, Chip["tone"]>;

export const KINDS = ["PHYSICAL", "DIGITAL", "SERVICE"] as const;
const LANGUAGES: readonly string[] = ["fa", "en"];

/** A key drawn in words where the panel has them, and as itself where it has not. */
const chipOf = (
  known: Readonly<Record<string, Chip["tone"]>>,
  group: string,
  key: string,
  { words }: Reading,
): Chip =>
  Object.hasOwn(known, key)
    ? { label: words(`${group}.${key}`), tone: known[key]! }
    : { label: key, tone: "neutral" };

export const stateChip = (key: string, reading: Reading) =>
  chipOf(KNOWN_STATES, "state", key, reading);
export const paymentChip = (key: string, reading: Reading) =>
  chipOf(PAYMENTS, "payment", key, reading);
export const linkChip = (key: string, reading: Reading) => chipOf(LINKS, "link", key, reading);

export const kindWord = (kind: string, { words }: Reading) =>
  (KINDS as readonly string[]).includes(kind) ? words(`kind.${kind}`) : kind;

export const languageWord = (locale: string | null | undefined, { words }: Reading) =>
  locale && LANGUAGES.includes(locale) ? words(`language.${locale}`) : locale;

/** An amount the server has, with the currency that came with it. */
export const amount = (
  minor: number | null | undefined,
  currency: string | undefined,
  reading: Reading,
) => (minor === null || minor === undefined ? null : reading.money(minor, currency ?? ""));

/** What came off the whole order, and what it came from. */
export const discountOf = (order: Order, reading: Reading): CellValue => {
  const title = amount(order.discountCents, order.currency, reading);
  return title === null
    ? null
    : {
        title,
        subtitle:
          (codesOf(order).length > 0 &&
            reading.words("code", { code: codesOf(order).join(", ") })) ||
          order.manualDiscountReason,
      };
};

/** Zero for a currency of the instance's own: what is typed is then what is sent. */
const digitsOf = (currency: string) => {
  try {
    return minorUnitDigits(currency);
  } catch {
    return 0;
  }
};

/** What a money box shows of an amount, and what is sent of what it holds. */
export const toMajor = (minor: number, currency: string) =>
  minorToMajorUnits(minor, currency, digitsOf(currency));
export const fromMajor = (major: number, currency: string) =>
  majorToMinorUnits(major, currency, digitsOf(currency));

/** The currency beside a money box, in the word the panel has for it. */
/** The unit beside an amount being typed: the currency's name in the reader's language. */
export const moneyUnit = (currency: string, reading: Reading) =>
  currency === "IRT" ? reading.words("toman") : currencyName(currency, null, reading);

export const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");

export const isDraft = ({ status }: Pick<Order, "status">) => status === "draft";

const said = (parts: readonly (string | null | undefined)[], between: string) =>
  parts.filter((part) => part?.trim()).join(between);

/** Whoever it is sent to; failing that, whoever is written to about it. */
export const customerName = ({ shipTo, email, phone, orderNumber }: Common) =>
  said([shipTo?.firstName, shipTo?.lastName], " ") || email || phone || orderNumber;

/** Every code on an order. `couponCode` is only the first of them. */
export const codesOf = ({ couponCodes, couponCode }: Pick<Order, "couponCodes" | "couponCode">) =>
  couponCodes?.length ? couponCodes : couponCode ? [couponCode] : [];

/** The day and the hours it is due, as they were booked. */
export const slotOf = (
  slot: { date: string; startTime: string; endTime: string } | null | undefined,
  { locale }: Reading,
) =>
  slot
    ? `${formatDay(slot.date, { locale })} · ${toLocaleDigits(`${slot.startTime}–${slot.endTime}`, locale)}`
    : null;

/** The point on a map, for a page outside the panel. */
export const mapOf = (
  at: { latitude?: number | null; longitude?: number | null } | null | undefined,
) =>
  typeof at?.latitude === "number" && typeof at.longitude === "number"
    ? `https://www.openstreetmap.org/?mlat=${at.latitude}&mlon=${at.longitude}#map=17/${at.latitude}/${at.longitude}`
    : null;

/**
 * An order by its number; a draft by whom it is for. A draft's number is the
 * server's placeholder (`DRAFT-<uuid>`) until it is finalised, which is an id,
 * not a name an operator says.
 */
export const orderTitle = (order: Common, { words }: Reading) =>
  isDraft(order)
    ? words("draft-for", { who: customerName(order) })
    : words("order-title", { number: order.orderNumber });

/** A draft's placeholder number, short enough to quote and isolated from the sentence around it. */
export const draftNumber = ({ orderNumber }: Pick<Common, "orderNumber">) =>
  `\u2066${orderNumber.length > 14 ? `${orderNumber.slice(0, 12)}…` : orderNumber}\u2069`;

export const addressLine = (to: ShipTo | null | undefined, { locale }: Reading) =>
  to
    ? said(
        [
          to.company,
          to.address1,
          to.address2,
          to.cityName ?? to.city,
          to.provinceName ?? to.province,
          to.zip,
          to.countryCode && regionName(to.countryCode, to.countryCode, { locale }),
        ],
        locale === "fa" ? "، " : ", ",
      )
    : null;

export const day = (at: string | null | undefined, { locale }: Reading) =>
  at ? formatDate(at, { locale }) : null;
export const moment = (at: string | null | undefined, { locale }: Reading) =>
  at ? formatDateTime(at, { locale }) : null;
