import {
  getWallet,
  listCurrencies,
  listUsers,
  listWalletEntries,
  listWallets,
} from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body, Row } from "@/lib/api/shapes";
import { currencyName } from "@/lib/format";
import type {
  Chip,
  FormBinding,
  FormDialogBinding,
  ListBinding,
  PageBinding,
  Reading,
  RecordBinding,
  TableBlockBinding,
} from "@/lib/pages/binding";

import { nameOf } from "../users/users";
import { AdjustDialog } from "./AdjustDialog";
import { UnfreezeDialog } from "./UnfreezeDialog";
import { depositHref, frozen, kindName, kindsHere, type Wallet } from "./wallet";
import { WalletOwner } from "./WalletOwner";
import { WalletStanding } from "./WalletStanding";
import { WalletSummary } from "./WalletSummary";

type Listed = Row<"listWallets", "wallets">;
type Entry = Row<"listWalletEntries", "items">;
type Currency = Row<"listCurrencies", "currencies">;

/** Whose wallet it is: the account's own name, which the server never leaves empty. */
const ownerOf = ({ user }: Pick<Wallet, "user">, { words }: Pick<Reading, "words">) =>
  user?.displayName ?? words("no-owner");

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
  Above: WalletOwner,
  rowId: ({ id }) => id,
  rowName: ({ title }) => title,
  rowParams: ({ id }) => ({ id }),
  columns: {
    who: { value: ownerOf },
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
  narrowedBy: { key: "kind", label: "kind", all: "every-kind", choices: kindsHere },
  columns: {
    code: { value: ({ code }) => code },
    // The order by the number the customer knows it by, or why it was made by hand.
    kind: {
      value: ({ kind, reason, reference }, reading) => ({
        title: kindName(kind, reading),
        subtitle: reference?.label ?? reason,
      }),
    },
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

const detail: RecordBinding<Wallet> = {
  kind: "record",
  source: { operation: getWallet, pick: (answer: Answer<"getWallet">) => answer.wallet },
  title: ({ title }) => title,
  subtitle: (wallet, { words }) =>
    words("detail-sub", {
      owner: ownerOf(wallet, { words }),
      code: wallet.code,
      currency: wallet.currencyCode,
    }),
  chips: standing,
  blocks: {
    callout: { kind: "custom", Component: WalletStanding },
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
    "summary.range": { kind: "custom", Component: WalletSummary },
  },
};

const moves = ({ drifted }: Pick<Wallet, "drifted">) => !drifted;

const freeze: FormDialogBinding<Wallet> = {
  kind: "form",
  fields: { reason: { name: "reason", required: false, rules: { maxLength: 500 } } },
  request: ({ reason }, _page, { id }) => {
    const why = typeof reason === "string" ? reason.trim() : "";
    return {
      params: { id },
      body: { status: "FROZEN", ...(why && { reason: why }) } satisfies Body<"setWalletStatus">,
    };
  },
};

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");

const newWallet: FormBinding<Wallet> = {
  kind: "form",
  fields: {
    owner: {
      name: "ownerUserId",
      choices: {
        operation: listUsers,
        choice: (user: Row<"listUsers", "users">) => ({
          value: user.id,
          label: nameOf(user) || user.id,
        }),
        search: { first: { operation: listUsers } },
      },
    },
    title: { name: "title", rules: { maxLength: 120 } },
    code: { name: "code", rules: { maxLength: 64 } },
    cur: {
      name: "currencyCode",
      choices: {
        operation: listCurrencies,
        choice: ({ code, name, isActive }: Currency, _page, _about, reading) =>
          isActive ? { value: code, label: currencyName(code, name, reading) } : null,
      },
    },
    purpose: { name: "purpose", rules: { maxLength: 200 } },
    def: { name: "isDefault" },
  },
  initial: { isDefault: false },
  request: (values) => ({
    body: {
      ownerUserId: text(values.ownerUserId),
      title: text(values.title),
      currencyCode: text(values.currencyCode),
      isDefault: values.isDefault === true,
      ...(text(values.code) && { code: text(values.code) }),
      ...(text(values.purpose) && { purpose: text(values.purpose) }),
    } satisfies Body<"createWallet">,
  }),
  // A code this customer already has is answered with the wallet they have.
  after: ({ wallet }: Answer<"createWallet">, tools) => tools.go("wallet", { id: wallet.id }),
};

export const binding: PageBinding = {
  recordName: ({ title }: Pick<Wallet, "title">) => title,
  views: { list, wallet: detail, newWallet },
  actions: {
    "credit-or-debit": { when: moves },
    freeze: { when: (wallet: Wallet) => !frozen(wallet) },
    unfreeze: { when: frozen },
    "open-the-order": {
      href: ({ reference }: Entry) =>
        reference?.type === "order" ? `/commerce/orders/${reference.id}` : null,
    },
    "open-the-deposit": {
      href: ({ reference }: Entry) =>
        reference?.type === "wallet_deposit" ? depositHref(reference.id) : null,
    },
  },
  dialogs: {
    adjust: { kind: "custom", Component: AdjustDialog },
    freeze,
    unfreeze: { kind: "custom", Component: UnfreezeDialog },
    unfreezeOwed: { kind: "custom", Component: UnfreezeDialog },
    backfill: {
      kind: "confirm",
      request: () => ({}),
      answered: ({ usersProcessed }: Answer<"backfillWallets">) => ({ count: usersProcessed }),
    },
  },
};
