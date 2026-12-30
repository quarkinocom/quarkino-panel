"use client";
import Link from "next/link";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  listRefundAttempts,
  recordOrderPaymentReturn,
  refundOrder,
} from "@/lib/api/generated/quarkino-operations";
import { usePage } from "@/lib/pages/PageProvider";

import {
  excessOf,
  halfRefunded,
  returnableByHand,
  unansweredRefund,
  type Refund,
} from "./money-back";
import { amount, type Order } from "./orders";

/** The one attempt, in the list where it is decided. */
export const attemptHref = ({ id }: Pick<Refund, "id">) =>
  `/commerce/refund-attempts${id ? `?f.ids=${encodeURIComponent(id)}` : ""}`;

/**
 * What the money of an order still asks of somebody, above its tabs until it is
 * done. Each amount is the server's.
 */
export function OrderStanding({ record: order }: { record: Order }) {
  const { offered, reading, tools } = usePage();
  const { words } = reading;
  const money = (cents: number) => amount(cents, order.currency, reading) ?? "";
  const silent = unansweredRefund(order);
  const over = excessOf(order);
  const due = order.moneyByHand?.dueCents ?? 0;
  const owed = order.settlement?.owedCents ?? 0;
  // One that was never paid waits for its first payment, which its state says.
  const owesAgain = owed > 0 && Boolean(order.paidAt) && !order.closedAt && !order.cancelledAt;
  // What was paid too much is part of what is due, and is said once.
  const dueAlone = due > over.hand;

  return (
    <div className="flex flex-col gap-3 empty:hidden">
      {silent && (
        <Alert
          variant="danger"
          title={words("money.silent-title", { amount: money(silent.amountCents) })}
          message={
            <div className="flex flex-col items-start gap-3">
              <p>{words("money.silent-body")}</p>
              {offered(listRefundAttempts) && (
                <Button asChild size="sm" variant="outline">
                  <Link href={attemptHref(silent)}>{words("money.settle")}</Link>
                </Button>
              )}
            </div>
          }
        />
      )}
      {halfRefunded(order) && (
        <Alert
          variant="danger"
          title={words("money.half-title", { amount: money(order.refundedCents ?? 0) })}
          message={
            <div className="flex flex-col items-start gap-3">
              <p>{words("money.half-body")}</p>
              {offered(refundOrder) && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => tools.open("refund", order, order.orderNumber)}
                >
                  {words("money.rest")}
                </Button>
              )}
            </div>
          }
        />
      )}
      {over.total > 0 && (
        <Alert
          variant="warning"
          title={words("money.over-title", { amount: money(over.total) })}
          message={
            over.gateway > 0 && over.hand > 0
              ? words("money.over-both", { gateway: money(over.gateway), hand: money(over.hand) })
              : words(over.gateway > 0 ? "money.over-gateway" : "money.over-hand")
          }
        />
      )}
      {due > 0 && dueAlone && (
        <Alert
          variant="warning"
          title={words("money.due-title", { amount: money(due) })}
          message={
            <div className="flex flex-col items-start gap-3">
              <p>{words("money.due-body")}</p>
              {returnableByHand(order) > 0 && offered(recordOrderPaymentReturn) && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => tools.open("recordReturn", order, order.orderNumber)}
                >
                  {words("return-action")}
                </Button>
              )}
            </div>
          }
        />
      )}
      {owesAgain && (
        <Alert
          variant="warning"
          title={words("money.owed-title", { amount: money(owed) })}
          message={words("money.owed-body")}
        />
      )}
    </div>
  );
}
