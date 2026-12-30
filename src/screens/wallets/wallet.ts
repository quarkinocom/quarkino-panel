import { getWalletDeposit, summariseWalletEntries } from "@/lib/api/generated/quarkino-operations";
import type { Answer } from "@/lib/api/shapes";
import type { ChoiceSource, PageParams, Reading, RecordSource } from "@/lib/pages/binding";

export type Wallet = Answer<"getWallet">["wallet"];
export type Summary = Answer<"summariseWalletEntries">;
type Deposit = Answer<"getWalletDeposit">["deposit"];

export const frozen = ({ status }: Pick<Wallet, "status">) => status === "FROZEN";

export const depositHref = (id: string) => `/commerce/wallet-deposits/${encodeURIComponent(id)}`;

/** The kinds of entry the core ships. A module may bring others, which are shown as they came. */
const KINDS: ReadonlySet<string> = new Set([
  "ORDER_PAYMENT",
  "ORDER_REFUND",
  "CASHBACK",
  "DEPOSIT",
  "DEPOSIT_REVERSAL",
  "ADMIN_ADJUST",
  "TRANSFER",
  "ACCOUNT_MERGE_OUT",
  "ACCOUNT_MERGE_IN",
]);

export const kindName = (kind: string, { words }: Reading) =>
  KINDS.has(kind) ? words(`kinds.${kind}`) : kind;

/** The kinds this wallet has entries of. One can go both ways, and is offered once. */
export const kindsHere: ChoiceSource = {
  operation: summariseWalletEntries,
  params: ({ id }: PageParams) => ({ id: id ?? "" }),
  pick: ({ kinds }: Summary) => [...new Set(kinds.map(({ kind }) => kind))],
  choice: (kind: string, _page, _about, reading) => ({
    value: kind,
    label: kindName(kind, reading),
  }),
};

/** The deposit whose refund froze the wallet, for what it still owes. */
export const owingDeposit = (id: string): RecordSource<Deposit> => ({
  operation: getWalletDeposit,
  params: () => ({ id }),
  pick: (answer: Answer<"getWalletDeposit">) => answer.deposit,
});

/** What was credited and spent before its money went back, less what was taken again. */
export const owedOf = (
  deposit: Pick<Deposit, "status" | "refundReportedAt" | "amountMinor" | "reversedMinor">,
): number =>
  deposit.status === "PAID" && deposit.refundReportedAt
    ? Math.max(0, deposit.amountMinor - deposit.reversedMinor)
    : 0;
