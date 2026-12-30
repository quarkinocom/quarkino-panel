import { isAppError, type AppError } from "@/lib/api/app-error";
import type { CellValue, Chip, Reading } from "@/lib/pages/binding";

import { isDraft, type Order } from "./orders";

/**
 * The gateway was asked for the money and did not say. The backend holds the
 * attempt for somebody to decide, so nothing here may offer to send it again.
 */
export const gatewaySilent = (error: unknown): error is AppError =>
  isAppError(error) && error.key === "order_payment.refund_unanswered";

/** Some of the money has to be given back by a person before the rest goes back. */
export const byHandFirst = (error: unknown): error is AppError =>
  isAppError(error) && error.key === "order.refund_return_by_hand_first";

export type Refund = NonNullable<Order["refunds"]>[number];

/** A refund nobody knows the end of: no other is sent until it is decided. */
export const unansweredRefund = ({ refunds }: Order): Refund | undefined =>
  refunds?.find(({ outcome }) => outcome === "ERROR");

const undecided = ({ refunds }: Order) =>
  refunds?.some(({ outcome }) => outcome === "ERROR" || outcome === "PENDING") ?? false;

/** What the server says is above the total, and who gives which part of it back. */
export const excessOf = ({ settlement }: Order) => ({
  total: settlement?.refundableCents ?? 0,
  gateway: settlement?.gatewayRefundableCents ?? 0,
  hand: settlement?.handReturnableCents ?? 0,
});

/** The order was paid, whether or not an edit has made it cost more since. */
const wasPaid = ({ paymentStatus, paidAt }: Order) =>
  paymentStatus === "PAID" || (paymentStatus === "PARTIALLY_PAID" && Boolean(paidAt));

export const refundable = (order: Order) =>
  !isDraft(order) && order.refundSupported === true && wasPaid(order) && !undecided(order);

/** Part of a refund went back and the gateway refused the rest. */
export const halfRefunded = (order: Order) =>
  refundable(order) &&
  (order.refundedCents ?? 0) > 0 &&
  (order.events ?? []).some(({ type }) => type === "partially_refunded");

export const excessRefundable = (order: Order) =>
  !order.closedAt && excessOf(order).gateway > 0 && !undecided(order);

/**
 * What a person has to give back and record: what is due, else what was paid too
 * much, else all that a gateway which gives nothing back has taken.
 */
export const returnableByHand = (order: Order): number => {
  if (isDraft(order) || order.closedAt) return 0;
  const { heldCents = 0, dueCents = 0 } = order.moneyByHand ?? {};
  if (dueCents > 0) return dueCents;
  const { hand } = excessOf(order);
  if (hand > 0) return hand;
  return order.refundSupported === false && wasPaid(order) ? heldCents : 0;
};

/** Where the money went, as the customer reads it. */
export const wentTo = ({ destination, method }: Refund, { words }: Reading) =>
  destination === "wallet"
    ? words("back.wallet")
    : (method?.label ?? words(destination === "original_method" ? "back.original" : "back.other"));

export const refundChip = ({ status, outcome }: Refund, { words }: Reading): Chip =>
  outcome === "ERROR"
    ? { label: words("back.silent"), tone: "warning" }
    : {
        label: words(`back.${status}`),
        tone: status === "succeeded" ? "success" : status === "failed" ? "danger" : "info",
      };

/** What only the shop knows of a refund: who says so, and by which reference. */
export const howKnown = (refund: Refund, { words }: Reading): CellValue => {
  const { status, outcome, failureReason, source, reference } = refund;
  if (status === "failed") {
    return { title: failureReason || words("back.failed"), subtitle: words("back.failed-note") };
  }
  if (outcome === "ERROR") return { title: words("back.waiting") };
  if (!source) return null;
  return {
    title: words(`back.${source}`),
    subtitle: reference ? words("back.reference", { reference }) : null,
  };
};
