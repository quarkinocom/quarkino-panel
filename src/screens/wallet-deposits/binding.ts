import {
  getWalletDeposit,
  listWalletDeposits,
  listWalletTopUpProducts,
} from "@/lib/api/generated/quarkino-operations";
import type { Answer, Row } from "@/lib/api/shapes";
import { formatDateTime } from "@/lib/format";
import type { Chip, ListBinding, PageBinding, Reading, RecordBinding } from "@/lib/pages/binding";

import { wayNames } from "../transactions/payment";
import { owedOf } from "../wallets/wallet";
import { fixedTabs } from "../saved-views";
import { DepositsAbove } from "./DepositsAbove";
import { DepositStanding } from "./DepositStanding";

type Listed = Row<"listWalletDeposits", "items">;
type Deposit = Answer<"getWalletDeposit">["deposit"];

const STATUS: Record<Listed["status"], { word: string; tone: Chip["tone"] }> = {
  PENDING: { word: "pending", tone: "warning" },
  PAID: { word: "paid", tone: "success" },
  FAILED: { word: "failed", tone: "danger" },
  CANCELLED: { word: "cancelled", tone: "neutral" },
  SUPERSEDED: { word: "superseded", tone: "neutral" },
  REVERSED: { word: "reversed", tone: "danger" },
};

/** A paid one whose money went back after the credit was spent says both. */
const standing = (
  deposit: Pick<Listed, "status" | "refundReportedAt" | "amountMinor" | "reversedMinor">,
  { words }: Reading,
): Chip[] => {
  const { word, tone } = STATUS[deposit.status];
  return [
    { label: words(word), tone },
    ...(owedOf(deposit) > 0 ? [{ label: words("still-owed"), tone: "danger" } as const] : []),
  ];
};

const PAYMENT_TONES: Record<string, Chip["tone"]> = {
  PENDING: "warning",
  CLAIMED: "warning",
  CONFIRMED: "success",
  FAILED: "danger",
  CANCELLED: "neutral",
};

/** How its payment stands. One bought at an app store has none here. */
const paymentStatus = ({ payment }: Pick<Listed, "payment">, { words }: Reading): Chip | null => {
  if (!payment) return null;
  const tone = PAYMENT_TONES[payment.status];
  return tone
    ? { label: words(`pay.${payment.status}`), tone }
    : { label: payment.status, tone: "neutral" };
};

/** Who it is for: the account's own name, which the server never leaves empty. */
const who = (deposit: Pick<Listed, "user" | "userId">) =>
  deposit.user?.displayName ?? deposit.userId;

/** The product by the title it had then, and its key under it. */
const product = ({ product }: Pick<Listed, "product">) => ({
  title: product?.title || product?.key || "",
  subtitle: product?.title ? product.key : null,
});

/** The store or the payment method, named the way the server names it. */
const paidBy = ({ paidBy }: Pick<Listed, "paidBy">) =>
  paidBy ? paidBy.label || paidBy.key || paidBy.providerKey : null;

/** What is credited is in the wallet's currency, what is paid in the product's own. */
const credit = (deposit: Pick<Listed, "amountMinor" | "currencyCode">, reading: Reading) =>
  reading.money(deposit.amountMinor, deposit.currencyCode);
const price = (deposit: Pick<Listed, "priceMinor" | "priceCurrencyCode">, reading: Reading) =>
  reading.money(deposit.priceMinor, deposit.priceCurrencyCode);

const list: ListBinding<Listed> = {
  kind: "list",
  operation: listWalletDeposits,
  savedViews: fixedTabs("wallet_deposits", undefined, {
    pending: { status: "PENDING" },
    reversed: { status: "REVERSED" },
  }),
  Above: DepositsAbove,
  rowId: ({ depositId }) => depositId,
  rowName: (deposit, reading) => `${who(deposit) ?? ""} ${credit(deposit, reading)}`.trim(),
  rowParams: ({ depositId }) => ({ id: depositId }),
  columns: {
    who: { value: (deposit) => ({ title: who(deposit) ?? "" }) },
    what: { value: product },
    credit: { value: credit },
    price: { value: price },
    by: { value: paidBy },
    st: { value: standing },
    when: { value: ({ createdAt }) => createdAt },
  },
  filters: {
    "from-to": { key: "created", range: true },
    product: {
      key: "productKey",
      choices: {
        operation: listWalletTopUpProducts,
        choice: ({ key, title }: Row<"listWalletTopUpProducts", "products">) =>
          key ? { value: key, label: title || key } : null,
      },
    },
    "paid-by": { key: "method", choices: wayNames },
    status: {
      key: "status",
      options: ({ words }) =>
        (Object.keys(STATUS) as Listed["status"][]).map((value) => ({
          value,
          label: words(STATUS[value].word),
        })),
    },
  },
};

const at = (value: string | null | undefined, { locale }: Reading) =>
  value ? formatDateTime(value, { locale }) : null;

const detail: RecordBinding<Deposit> = {
  kind: "record",
  source: {
    operation: getWalletDeposit,
    pick: (answer: Answer<"getWalletDeposit">) => answer.deposit,
  },
  title: (deposit, reading) =>
    reading.words("title", { amount: credit(deposit, reading), name: who(deposit) ?? "" }),
  subtitle: (deposit, reading) =>
    reading.words("detail-sub", {
      product: product(deposit).title,
      by: paidBy(deposit) ?? "",
      date: at(deposit.createdAt, reading) ?? "",
    }),
  chips: standing,
  blocks: {
    callout: { kind: "custom", Component: DepositStanding },
    "details.fields": {
      kind: "fields",
      rows: {
        id: { value: ({ depositId }: Deposit) => depositId },
        credit: { value: credit },
        "price-paid": { value: price },
        product: {
          value: (deposit: Deposit) => {
            const { title, subtitle } = product(deposit);
            return subtitle ? `${title} (${subtitle})` : title;
          },
        },
        "paid-by": { value: paidBy },
        "payment-tracking-code": { value: ({ payment }: Deposit) => payment?.trackingCode },
        "payment-status": { value: paymentStatus },
        "paid-at": { value: ({ paidAt }: Deposit, reading) => at(paidAt, reading) },
        "ledger-entry": { value: ({ entryId }: Deposit) => entryId },
        "credit-taken-back": {
          value: ({ reversedMinor, currencyCode }: Deposit, { money }) =>
            money(reversedMinor, currencyCode),
        },
        "refund-reported": {
          value: ({ refundReportedAt }: Deposit, reading) => at(refundReportedAt, reading),
        },
        "still-owed": {
          value: (deposit: Deposit, { money }) => {
            const owed = owedOf(deposit);
            return owed > 0 ? money(owed, deposit.currencyCode) : null;
          },
          empty: "nothing-owed",
        },
        "reject-reason": { value: ({ rejectReason }: Deposit) => rejectReason },
      },
    },
  },
};

export const binding: PageBinding = {
  recordName: (deposit: Deposit) => deposit.depositId,
  views: { list, detail },
  actions: {
    wallet: { href: ({ walletId }: Deposit) => `/commerce/wallets/${walletId}` },
    // Where what became of it is decided: its one payment, in the payments' own list.
    payment: {
      href: ({ depositId, payment }: Deposit) =>
        payment
          ? `/commerce/payment-transactions?f.kind=wallet_deposit&f.relatedId=${encodeURIComponent(depositId)}`
          : null,
    },
  },
};
