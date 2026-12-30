import type { StatusTone } from "@/components/ui/status-chip";
import {
  listNotificationDeliveries,
  listNotificationEvents,
} from "@/lib/api/generated/quarkino-operations";
import type { Answer, Row } from "@/lib/api/shapes";
import { formatList } from "@/lib/format";
import type { Chip, ListBinding, Reading } from "@/lib/pages/binding";

import { providerNames } from "./providers";
import { kindChip, KINDS, type NotificationEvent } from "./notifications";

export type Delivery = Row<"listNotificationDeliveries", "deliveries">;
export type DeliveryDetail = Answer<"getNotificationDelivery">["delivery"];
export type Try = DeliveryDetail["attemptLog"][number];

/** The server's own word where the panel has none for it: these sets are open. */
const said =
  (group: string, known: readonly string[]) =>
  (value: string, { words }: Reading): string =>
    known.includes(value) ? words(`${group}.${value}`) : value;

export const failureOf = said("failure", ["retry_here", "retry_elsewhere", "terminal"]);
const outcomeWord = said("outcome", ["OK", "FAILED", "REFUSED"]);
const receiptWord = said("receipt", [
  "not_supported",
  "pending",
  "delivered",
  "undelivered",
  "unknown",
]);
export const audienceOf = said("audience", ["USER", "ADMIN", "BOTH"]);

const STATUSES = [
  "QUEUED",
  "SENT",
  "FAILED",
  "SKIPPED",
] as const satisfies readonly Delivery["status"][];
const STATUS_TONES: Record<Delivery["status"], StatusTone> = {
  QUEUED: "info",
  SENT: "success",
  FAILED: "danger",
  SKIPPED: "warning",
};

/** How it went, and beside it that nobody but an operator was to get it. */
export const statusChips = (
  { status, isTest }: Pick<Delivery, "status" | "isTest">,
  { words }: Reading,
): Chip[] => [
  { label: words(`status.${status}`), tone: STATUS_TONES[status] },
  ...(isTest ? [{ label: words("test"), tone: "neutral" as const }] : []),
];

export const outcomeChip = ({ outcome }: Try, reading: Reading): Chip => ({
  label: outcomeWord(outcome, reading),
  tone: outcome === "OK" ? "success" : "danger",
});

/** What one try used, cost and is known to have come to. */
export const tryDetail = (
  { units, costMinor, currencyCode, receiptState, failureClass }: Try,
  reading: Reading,
): string =>
  formatList(
    [
      ...(units > 0 ? [reading.words("units", { n: units })] : []),
      ...(currencyCode ? [reading.money(costMinor, currencyCode)] : []),
      ...(failureClass
        ? [failureOf(failureClass, reading)]
        : // Nothing that was not taken has a receipt to wait for.
          [receiptWord(receiptState, reading)]),
    ],
    { locale: reading.locale },
  );

const kindOf = (kind: string, reading: Reading): Chip => {
  const known = KINDS.find((one) => one === kind);
  return known ? kindChip(known, reading) : { label: kind, tone: "neutral" };
};

export const deliveries: ListBinding<Delivery> = {
  kind: "list",
  operation: listNotificationDeliveries,
  searchAs: "userId",
  rowId: (one) => one.id,
  rowName: (one) => one.eventKey,
  // The design counts thirty days; the line counts every delivery the list holds.
  counts: [{ words: "count-deliveries" }],
  filters: {
    event: {
      key: "eventKey",
      choices: {
        operation: listNotificationEvents,
        // The groups come twenty at a time unless more are asked for, and there are no more.
        pick: (answer: Answer<"listNotificationEvents">) =>
          answer.groups.flatMap(({ events }) => events),
        choice: ({ key, label }: NotificationEvent) => ({ value: key, label: `${label} · ${key}` }),
      },
    },
    "channel-kind": {
      key: "channelKind",
      options: ({ words }) => KINDS.map((kind) => ({ value: kind, label: words(`kind.${kind}`) })),
    },
    status: {
      key: "status",
      options: ({ words }) =>
        STATUSES.map((status) => ({ value: status, label: words(`status.${status}`) })),
    },
    date: { key: "created", range: true },
  },
  columns: {
    ev: { value: (one) => one.eventKey },
    to: { value: (one) => one.recipient },
    kind: { value: (one, reading) => kindOf(one.channelKind, reading) },
    ch: {
      value: ({ channelType }) => (channelType ? [{ label: channelType, tone: "neutral" }] : null),
      names: providerNames,
    },
    s: { value: statusChips },
    tries: { value: (one) => one.attempts },
    at: { value: (one) => one.createdAt, sort: "createdAt" },
  },
};
