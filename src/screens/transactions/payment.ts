import type { Row } from "@/lib/api/shapes";
import type { Chip, Reading } from "@/lib/pages/binding";

export type Payment = Row<"listPaymentTransactions", "transactions">;

/** Who paid: the account's own name, never left empty by the server. */
export const payerOf = (payment: Pick<Payment, "user">, { words }: Reading) =>
  payment.user?.displayName ?? words("unknown-payer");

export const STATUS: Record<string, { word: string; tone: Chip["tone"] }> = {
  PENDING: { word: "pending", tone: "neutral" },
  CLAIMED: { word: "claimed", tone: "warning" },
  CONFIRMED: { word: "confirmed", tone: "success" },
  FAILED: { word: "failed", tone: "danger" },
  CANCELLED: { word: "cancelled", tone: "neutral" },
};

export const status = ({ status }: Pick<Payment, "status">, { words }: Reading): Chip => {
  const known = STATUS[status];
  return known
    ? { label: words(known.word), tone: known.tone }
    : { label: status, tone: "neutral" };
};
