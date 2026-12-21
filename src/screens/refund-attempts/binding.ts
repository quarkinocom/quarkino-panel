import { listRefundAttempts } from "@/lib/api/generated/quarkino-operations";
import type { Answer, Row } from "@/lib/api/shapes";
import type { Chip, ListBinding, PageBinding, Reading } from "@/lib/pages/binding";

import { ResolveDialog } from "./ResolveDialog";
import type { Attempt } from "./attempt";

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

const list: ListBinding<Listed> = {
  kind: "list",
  operation: listRefundAttempts,
  pick: ({ attempts }: Answer<"listRefundAttempts">) => attempts,
  searchText: ({ orderNumber, refundRef }) => `${orderNumber} ${refundRef ?? ""}`,
  rowId: ({ id }) => id,
  rowName: ({ orderNumber }) => orderNumber,
  columns: {
    order: { value: ({ orderNumber }) => orderNumber },
    amount: {
      value: (attempt, reading) => reading.money(attempt.amountMinor, attempt.currency),
    },
    status: { value: status },
    ref: { value: ({ refundRef }) => refundRef },
    age: { value: ({ claimedAt }) => claimedAt },
  },
};

export const binding: PageBinding = {
  recordName: ({ orderNumber }: Attempt) => orderNumber,
  views: { list },
  actions: {
    "record-the-outcome": { when: open },
    "open-the-order": { href: ({ orderId }: Attempt) => `/commerce/orders/${orderId}` },
  },
  dialogs: { resolve: { kind: "custom", Component: ResolveDialog } },
};
