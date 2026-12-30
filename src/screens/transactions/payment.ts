import { listPaymentMethods } from "@/lib/api/generated/quarkino-operations";
import type { Answer, Row } from "@/lib/api/shapes";
import type { ChoiceSource, Chip, Reading } from "@/lib/pages/binding";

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

/** The marks the server puts on a payment for an operator to look at. */
export const FLAGS: Record<string, Chip["tone"]> = {
  "payments.not_applied": "danger",
  "payments.second_charge": "danger",
  "payments.amount_mismatch": "danger",
  "payments.charge_reused": "danger",
  "payments.apply_refused": "danger",
  "payments.follow_up_failed": "warning",
  "payments.recheck_unresolved": "warning",
  "payments.kind_undeclared": "warning",
  "payments.disputed": "danger",
  "payments.dispute_lost": "danger",
};

export const flagName = (flag: string, { words }: Reading) =>
  flag in FLAGS ? words(`flags.${flag.slice("payments.".length)}`) : flag;

/** A mark newer than the panel is shown as it came. */
export const flagChip = ({ opsFlag }: Pick<Payment, "opsFlag">, reading: Reading): Chip | null =>
  opsFlag ? { label: flagName(opsFlag, reading), tone: FLAGS[opsFlag] ?? "warning" } : null;

/** What a payment can be for. */
export const KINDS = ["order", "wallet_deposit"] as const;

export const paidFor = ({ relatedType }: Pick<Payment, "relatedType">, { words }: Reading) =>
  KINDS.some((kind) => kind === relatedType) ? words(relatedType!) : relatedType;

/** The money can be said to have arrived, or not: a receipt, or money a person took. */
export const decidable = ({ status, direction, providerKey, opsFlag }: Payment): boolean =>
  direction !== "OUT" &&
  (status === "CLAIMED" ||
    (status === "PENDING" &&
      (providerKey === "offline" ||
        opsFlag === "payments.amount_mismatch" ||
        opsFlag === "payments.apply_refused")));

/** The bank never answered for it: it is closed, and can be asked about once more. */
export const unanswered = ({ status, opsFlag }: Pick<Payment, "status" | "opsFlag">): boolean =>
  status === "FAILED" && opsFlag === "payments.recheck_unresolved";

/** What the ways to pay are called: a method by its own name, else its provider's. */
export const wayNames: ChoiceSource = {
  operation: listPaymentMethods,
  pick: ({ methods, providers = [] }: Answer<"listPaymentMethods">) => [...methods, ...providers],
  choice: (way: Way) => ({
    value: way.key,
    label:
      "localizedLabel" in way
        ? way.localizedLabel || way.label || way.key
        : way.displayTitle || way.title,
  }),
};
type Way =
  | Answer<"listPaymentMethods">["methods"][number]
  | NonNullable<Answer<"listPaymentMethods">["providers"]>[number];
