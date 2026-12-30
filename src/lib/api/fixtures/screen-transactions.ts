import {
  confirmPaymentTransaction,
  listPaymentTransactions,
  readPaymentTransactionReceipt,
  rejectPaymentTransaction,
} from "../generated/quarkino-operations.ts";
import type { Row } from "../shapes.ts";
import { file, ok, paged, refuse, type FixtureAnswer } from "./screen-answers.ts";

type Payment = Row<"listPaymentTransactions", "transactions">;

const person = (id: string, displayName: string) => ({
  id,
  displayName,
  avatarUrl: null,
  deleted: false,
});

const payment = (
  id: string,
  trackingCode: string,
  status: string,
  amountMinor: number,
  currencyCode: string,
  payer: [string, string],
  createdAt: string,
  more: Partial<Payment> = {},
): Payment => ({
  id,
  trackingCode,
  status,
  amountMinor,
  currencyCode,
  providerKey: "offline",
  methodKey: "card-to-card",
  direction: "IN",
  user: person(payer[0], payer[1]),
  userId: payer[0],
  relatedType: "order",
  relatedId: "ord_1",
  bankRef: "BANK-1",
  providerRef: null,
  opsFlag: null,
  reason: null,
  receiptAssetId: null,
  claimedAt: createdAt,
  confirmedAt: null,
  failedAt: null,
  cancelledAt: null,
  createdAt,
  ...more,
});

/** Invented payments, every figure in the smallest unit of its currency. */
export function transactionAnswers(): FixtureAnswer[] {
  let payments: Payment[] = [
    payment(
      "pay_1",
      "PAY-2026-000123",
      "CLAIMED",
      1840000,
      "IRT",
      ["usr_negar", "Negar Rezaei"],
      "2026-12-19T10:42:00.000Z",
      { receiptAssetId: "ast_1" },
    ),
    payment(
      "pay_2",
      "PAY-2026-000124",
      "CLAIMED",
      1250,
      "EUR",
      ["usr_ali", "Ali Nouri"],
      "2026-12-19T09:00:00.000Z",
      { opsFlag: "payments.amount_mismatch", relatedId: "ord_2" },
    ),
    payment(
      "pay_3",
      "PAY-2026-000120",
      "CONFIRMED",
      20000,
      "USD",
      ["usr_sara", "Sara Mohammadi"],
      "2026-12-17T09:00:00.000Z",
      { relatedId: "ord_7" },
    ),
    payment(
      "pay_4",
      "PAY-2026-000119",
      "FAILED",
      500000,
      "IRT",
      ["usr_zahra", "Zahra Karimi"],
      "2026-12-16T09:00:00.000Z",
      { relatedType: "wallet_deposit", relatedId: "dep_1" },
    ),
    payment(
      "pay_5",
      "PAY-2026-000098",
      "FAILED",
      720000,
      "IRT",
      ["usr_negar", "Negar Rezaei"],
      "2026-12-15T09:00:00.000Z",
      {
        providerKey: "zarinpal",
        methodKey: "zarinpal",
        opsFlag: "payments.recheck_unresolved",
        reason: "The bank could not be reached to confirm this payment, so it was closed.",
        bankRef: null,
        providerRef: "GW-98",
      },
    ),
    payment(
      "pay_6",
      "PAY-2026-000095",
      "CONFIRMED",
      890000,
      "IRT",
      ["usr_ali", "Ali Nouri"],
      "2026-12-14T09:00:00.000Z",
      { providerKey: "stripe", methodKey: "stripe", opsFlag: "payments.disputed" },
    ),
    payment(
      "pay_7",
      "PAY-2026-000090",
      "PENDING",
      910000,
      "IRT",
      ["usr_sara", "Sara Mohammadi"],
      "2026-12-13T09:00:00.000Z",
      { providerKey: "zarinpal", methodKey: "zarinpal", bankRef: null },
    ),
  ];

  const missing = () => refuse(404, "NOT_FOUND", "payment.not_found", "There is no such payment.");
  /** Confirming settles once: a second time answers the same, and a finished attempt is refused. */
  const decide = (id: string, next: "CONFIRMED" | "FAILED", reason?: string) => {
    const found = payments.find((one) => one.id === id);
    if (!found) return missing();
    // Asked again, the invented gateway says it was paid; put aside, only the mark comes off.
    if (found.opsFlag === "payments.recheck_unresolved") {
      payments = payments.map((one) =>
        one.id === id ? { ...one, status: next, opsFlag: null } : one,
      );
      return ok({ transaction: { id, status: next } });
    }
    if (found.status === next) return ok({ transaction: { id, status: next } });
    if (found.status !== "CLAIMED" && found.status !== "PENDING") {
      return refuse(409, "CONFLICT", "payment.already_decided", "This payment is already decided.");
    }
    payments = payments.map((one) =>
      one.id === id ? { ...one, status: next, ...(reason ? { reason } : {}) } : one,
    );
    return ok({ transaction: { id, status: next } });
  };

  return [
    [
      listPaymentTransactions,
      (request) => {
        const { status: wanted, orderId, kind, opsFlag, providerKey, attention } = request.query;
        return paged(
          "transactions",
          payments.filter(
            (one) =>
              (!wanted || one.status === wanted) &&
              (!kind || one.relatedType === kind) &&
              (!opsFlag || one.opsFlag === opsFlag) &&
              (!providerKey || one.providerKey === providerKey) &&
              (attention !== "flagged" || Boolean(one.opsFlag)) &&
              (!orderId || (one.relatedType === "order" && one.relatedId === orderId)),
          ),
          request,
        );
      },
    ],
    [confirmPaymentTransaction, ({ params }) => decide(params.id!, "CONFIRMED")],
    [
      rejectPaymentTransaction,
      ({ params, body }) => decide(params.id!, "FAILED", String(body.reason ?? "") || undefined),
    ],
    [
      readPaymentTransactionReceipt,
      ({ params }) => {
        const found = payments.find(({ id }) => id === params.id);
        return found?.receiptAssetId
          ? file("receipt.jpg", "receipt", "image/jpeg")
          : refuse(404, "NOT_FOUND", "payment.no_receipt", "There is no receipt.");
      },
    ],
  ];
}
