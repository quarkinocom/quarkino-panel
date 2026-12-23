import {
  getWallet,
  listWalletEntries,
  listWallets,
  summariseWalletEntries,
} from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body, Row } from "@/lib/api/shapes";
import type {
  Chip,
  ListBinding,
  PageBinding,
  Reading,
  RecordBinding,
  TableBlockBinding,
} from "@/lib/pages/binding";
import { perAnswer } from "@/lib/pages/per-answer";

import { AdjustDialog } from "./AdjustDialog";
import { WalletOwner } from "./WalletOwner";

type Listed = Row<"listWallets", "wallets">;
type Wallet = Answer<"getWallet">["wallet"];
type Entry = Row<"listWalletEntries", "items">;
type Summary = Answer<"summariseWalletEntries">;
type Kind = Summary["kinds"][number] & { currencyCode: string };
type Status = Body<"setWalletStatus">["status"];

/** An amount the server may leave out is left out, not made up. */
const amount = (minor: number | undefined, currency: string, { money }: Reading) =>
  minor === undefined ? null : money(minor, currency);

const standing = (
  wallet: Pick<Listed, "status" | "isDefault" | "drifted">,
  { words }: Reading,
): Chip[] => [
  wallet.status === "FROZEN"
    ? { label: words("frozen"), tone: "warning" }
    : { label: words("active"), tone: "success" },
  ...(wallet.isDefault ? [{ label: words("default"), tone: "info" } as Chip] : []),
  ...(wallet.drifted ? [{ label: words("drifted"), tone: "danger" } as Chip] : []),
];

const list: ListBinding<Listed> = {
  kind: "list",
  operation: listWallets,
  searchAs: "userId",
  needsSearch: "search-first",
  Above: WalletOwner,
  rowId: ({ id }) => id,
  rowName: ({ title }) => title,
  rowParams: ({ id }) => ({ id }),
  columns: {
    title: { value: ({ title, code }) => ({ title, subtitle: code }) },
    cur: { value: ({ currencyCode }) => currencyCode },
    bal: { value: (wallet, reading) => amount(wallet.balanceMinor, wallet.currencyCode, reading) },
    held: { value: (wallet, reading) => amount(wallet.heldMinor, wallet.currencyCode, reading) },
    avail: {
      value: (wallet, reading) => reading.money(wallet.availableMinor, wallet.currencyCode),
    },
    status: { value: standing },
  },
  filters: { created: { key: "created", range: true } },
};

const entries: TableBlockBinding<Entry> = {
  kind: "table",
  operation: listWalletEntries,
  rowId: ({ id }) => id,
  rowName: ({ code, kind }) => (code === null ? kind : String(code)),
  empty: "no-entries",
  columns: {
    code: { value: ({ code }) => code },
    kind: { value: ({ kind }) => kind },
    amt: {
      value: (entry, reading) =>
        reading.words(entry.direction === "CREDIT" ? "credit-amount" : "debit-amount", {
          amount: reading.money(entry.amountMinor, entry.currencyCode),
        }),
    },
    after: {
      value: ({ balanceAfterMinor, currencyCode }, reading) =>
        balanceAfterMinor === null ? null : reading.money(balanceAfterMinor, currencyCode),
    },
    when: { value: ({ createdAt }) => createdAt },
  },
};

/** Each kind's total is in the summary's own currency. */
const kindsOf = perAnswer((answer: Summary): Kind[] =>
  answer.kinds.map((kind) => ({ ...kind, currencyCode: answer.currencyCode })),
);

const byKind: TableBlockBinding<Kind> = {
  kind: "table",
  operation: summariseWalletEntries,
  pick: kindsOf,
  rowId: ({ kind, direction }) => `${kind}:${direction}`,
  rowName: ({ kind }) => kind,
  empty: "no-entries",
  columns: {
    k: { value: ({ kind }) => kind },
    d: {
      value: ({ direction }, { words }): Chip =>
        direction === "CREDIT"
          ? { label: words("credit"), tone: "success" }
          : { label: words("debit"), tone: "warning" },
    },
    n: { value: ({ count }) => count },
    t: {
      value: ({ totalMinor, currencyCode }, reading) => reading.money(totalMinor, currencyCode),
    },
  },
};

const detail: RecordBinding<Wallet> = {
  kind: "record",
  source: { operation: getWallet, pick: (answer: Answer<"getWallet">) => answer.wallet },
  title: ({ title }) => title,
  subtitle: ({ code, currencyCode }, { words }) =>
    words("detail-sub", { code, currency: currencyCode }),
  chips: standing,
  blocks: {
    "entries.stats": {
      kind: "stats",
      items: {
        balance: { value: (w: Wallet, r) => amount(w.balanceMinor, w.currencyCode, r) },
        "held-for-checkouts": { value: (w: Wallet, r) => amount(w.heldMinor, w.currencyCode, r) },
        available: { value: (w: Wallet, r) => r.money(w.availableMinor, w.currencyCode) },
        "ledger-drift": { value: (w: Wallet, r) => amount(w.driftMinor, w.currencyCode, r) },
      },
    },
    "entries.entries-newest-first": entries,
    "entries.wallet": {
      kind: "fields",
      rows: {
        code: { value: ({ code }: Wallet) => code },
        currency: { value: ({ currencyCode }: Wallet) => currencyCode },
        purpose: { value: ({ purpose }: Wallet) => purpose },
        default: { value: ({ isDefault }: Wallet) => isDefault },
      },
    },
    "summary.stats": {
      kind: "stats",
      source: { operation: summariseWalletEntries },
      items: {
        opening: { value: (s: Summary, r) => r.money(s.openingMinor, s.currencyCode) },
        closing: { value: (s: Summary, r) => r.money(s.closingMinor, s.currencyCode) },
      },
    },
    "summary.by-kind": byKind,
  },
};

const frozen = ({ status }: Pick<Wallet, "status">) => status === "FROZEN";

const setStatus = (next: Status) => ({
  kind: "confirm" as const,
  request: ({ id }: Pick<Wallet, "id">) => ({
    params: { id },
    body: { status: next } satisfies Body<"setWalletStatus">,
  }),
});

export const binding: PageBinding = {
  recordName: ({ title }: Pick<Wallet, "title">) => title,
  views: { list, wallet: detail },
  actions: {
    freeze: { when: (wallet: Wallet) => !frozen(wallet) },
    unfreeze: { when: frozen },
  },
  dialogs: {
    adjust: { kind: "custom", Component: AdjustDialog },
    freeze: setStatus("FROZEN"),
    unfreeze: setStatus("ACTIVE"),
    backfill: { kind: "confirm", request: () => ({}) },
  },
};
