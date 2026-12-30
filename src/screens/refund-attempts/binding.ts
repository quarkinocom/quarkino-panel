import { listRefundAttempts } from "@/lib/api/generated/quarkino-operations";
import type { Body, Row } from "@/lib/api/shapes";
import type {
  Chip,
  FormDialogBinding,
  ListBinding,
  PageBinding,
  Reading,
} from "@/lib/pages/binding";

import type { Attempt } from "./attempt";
import { HowToDialog } from "./HowToDialog";

type Listed = Row<"listRefundAttempts", "attempts">;

/** A refund the gateway never answered. Only these can be settled by hand. */
const open = ({ outcome }: Pick<Attempt, "outcome">) =>
  outcome === "ERROR" || outcome === "PENDING";

const status = ({ outcome }: Pick<Listed, "outcome">, { words }: Reading): Chip =>
  outcome === "ERROR"
    ? { label: words("error"), tone: "danger" }
    : outcome === "PENDING"
      ? { label: words("pending"), tone: "warning" }
      : { label: outcome, tone: "neutral" };

/** In minutes. */
const AGES = ["60", "360", "1440", "10080"] as const;

const list: ListBinding<Listed> = {
  kind: "list",
  operation: listRefundAttempts,
  rowId: ({ id }) => id,
  rowName: ({ orderNumber }) => orderNumber,
  // Left alone, the server lists a pending one once its gateway has had fifteen minutes.
  filters: {
    "pending-older-than": {
      key: "stalePendingMinutes",
      options: ({ words }) => AGES.map((value) => ({ value, label: words(`age-${value}`) })),
    },
    requested: { key: "claimed", range: true },
  },
  columns: {
    order: { value: ({ orderNumber }) => orderNumber },
    prov: { value: ({ providerKey }) => providerKey },
    amount: {
      value: (attempt, reading) => reading.money(attempt.amountMinor, attempt.currency),
      sort: "amountMinor",
    },
    status: { value: status },
    ref: { value: ({ refundRef }) => refundRef },
    age: { value: ({ claimedAt }) => claimedAt, sort: "claimedAt" },
  },
};

/** What the gateway's own statement showed. Final, so the title names the amount and the order. */
const resolve: FormDialogBinding<Attempt> = {
  kind: "form",
  values: (attempt, reading) => ({
    amount: reading.money(attempt.amountMinor, attempt.currency),
    order: attempt.orderNumber,
  }),
  fields: {
    outcome: {
      name: "outcome",
      values: {
        "the-money-went-back-succeeded": "SUCCEEDED",
        "it-did-not-go-back-failed": "FAILED",
      },
    },
    note: { name: "note", rules: { maxLength: 2000 } },
    ref: { name: "refundRef", rules: { maxLength: 200 } },
  },
  // Too young: its gateway may still answer, so there is nothing to decide yet.
  overtaken: ["refund_resolution.attempt_in_flight"],
  request: ({ outcome, note, refundRef: typed }, _page, attempt) => {
    const refundRef = typeof typed === "string" ? typed.trim() : "";
    return {
      params: { id: attempt.id },
      body: {
        outcome: outcome === "FAILED" ? "FAILED" : "SUCCEEDED",
        note: typeof note === "string" ? note.trim() : "",
        ...(refundRef ? { refundRef } : {}),
      } satisfies Body<"resolveRefundAttempt">,
    };
  },
};

export const binding: PageBinding = {
  recordName: ({ orderNumber }: Attempt) => orderNumber,
  views: { list },
  actions: {
    "record-the-outcome": { when: open },
    "open-the-order": { href: ({ orderId }: Attempt) => `/commerce/orders/${orderId}` },
  },
  dialogs: { resolve, howto: { kind: "custom", Component: HowToDialog } },
};
