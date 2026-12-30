import {
  countWalletDeposits,
  getWalletDeposit,
  listWalletDeposits,
} from "../generated/quarkino-operations.ts";
import type { Answer, Row } from "../shapes.ts";
import { ok, refuse, type FixtureAnswer, type FixtureRequest } from "./screen-answers.ts";
import { cursored } from "./screen-cursor.ts";

type Deposit = Answer<"getWalletDeposit">["deposit"];
type Listed = Row<"listWalletDeposits", "items">;

const person = (id: string, displayName: string) => ({
  id,
  displayName,
  avatarUrl: null,
  deleted: false,
});

/** Invented deposits, in the currencies a wallet can be in: the figures are minor units. */
const seed = (): Deposit[] => [
  {
    depositId: "dep_1",
    walletId: "wal_negar",
    userId: "usr_negar",
    user: person("usr_negar", "Negar Rezaei"),
    status: "PAID",
    amountMinor: 100000,
    currencyCode: "IRT",
    priceMinor: 100000,
    priceCurrencyCode: "IRT",
    product: { key: "credit-100", title: "100,000 credit" },
    paidBy: { kind: "method", key: "gateway", label: "Gateway" },
    payment: { trackingCode: "TRK-1001", status: "CONFIRMED" },
    rejectReason: null,
    reversedMinor: 0,
    refundReportedAt: null,
    entryId: "ent_1",
    paidAt: "2026-12-18T14:02:00.000Z",
    createdAt: "2026-12-18T13:58:00.000Z",
  },
  {
    depositId: "dep_2",
    walletId: "wal_ali",
    userId: "usr_ali",
    user: person("usr_ali", "Ali Nouri"),
    status: "PENDING",
    amountMinor: 1250,
    currencyCode: "EUR",
    priceMinor: 1250,
    priceCurrencyCode: "EUR",
    product: { key: "free-amount", title: null },
    paidBy: { kind: "method", key: "bank-transfer", label: null },
    payment: { trackingCode: null, status: "PENDING" },
    rejectReason: null,
    reversedMinor: 0,
    refundReportedAt: null,
    entryId: null,
    paidAt: null,
    createdAt: "2026-12-18T11:00:00.000Z",
  },
  {
    depositId: "dep_3",
    walletId: "wal_zahra",
    userId: "usr_zahra",
    user: person("usr_zahra", "Zahra Karimi"),
    status: "REVERSED",
    amountMinor: 550000,
    currencyCode: "IRT",
    priceMinor: 500000,
    priceCurrencyCode: "IRT",
    product: { key: "credit-500", title: "500,000 + bonus" },
    paidBy: { kind: "store", key: "app-store", label: "App store", providerKey: "apple" },
    payment: { trackingCode: "TRK-1003", status: "CONFIRMED" },
    rejectReason: null,
    reversedMinor: 550000,
    refundReportedAt: "2026-12-18T17:15:00.000Z",
    entryId: "ent_3",
    paidAt: "2026-12-18T14:02:00.000Z",
    createdAt: "2026-12-18T14:00:00.000Z",
  },
  {
    depositId: "dep_4",
    walletId: "wal_hossein",
    userId: "usr_hossein",
    user: person("usr_hossein", "Hossein Moradi"),
    status: "FAILED",
    amountMinor: 20000,
    currencyCode: "USD",
    priceMinor: 20000,
    priceCurrencyCode: "USD",
    product: { key: "free-amount", title: null },
    paidBy: { kind: "method", key: "bank-transfer", label: null },
    payment: { trackingCode: "TRK-1004", status: "FAILED" },
    rejectReason: "The receipt does not show this amount.",
    reversedMinor: 0,
    refundReportedAt: null,
    entryId: null,
    paidAt: null,
    createdAt: "2026-12-16T09:30:00.000Z",
  },
  {
    depositId: "dep_5",
    walletId: "wal_hossein",
    userId: "usr_hossein",
    user: person("usr_hossein", "Hossein Moradi"),
    status: "PAID",
    amountMinor: 550000,
    currencyCode: "IRT",
    priceMinor: 500000,
    priceCurrencyCode: "IRT",
    product: { key: "credit-500", title: "500,000 + bonus" },
    paidBy: { kind: "provider", key: "cafebazaar", label: "Cafe Bazaar" },
    payment: null,
    rejectReason: null,
    reversedMinor: 0,
    // The money went back after the credit was spent, so nothing was taken again.
    refundReportedAt: "2026-12-18T14:50:00.000Z",
    entryId: "ent_5",
    paidAt: "2026-12-16T07:01:00.000Z",
    createdAt: "2026-12-16T07:00:00.000Z",
  },
];

export function walletDepositAnswers(): FixtureAnswer[] {
  const deposits = seed();
  const asked = ({ query: { status, userId, productKey } }: FixtureRequest): Listed[] =>
    deposits.filter(
      (one) =>
        (!status || one.status === status) &&
        (!userId || one.userId === userId) &&
        (!productKey || one.product?.key === productKey),
    );
  return [
    [listWalletDeposits, (request) => cursored(asked(request), request)],
    [countWalletDeposits, (request) => ok({ count: asked(request).length })],
    [
      getWalletDeposit,
      ({ params }) => {
        const found = deposits.find(({ depositId }) => depositId === params.id);
        return found
          ? ok({ deposit: found })
          : refuse(404, "NOT_FOUND", "wallet_deposit.not_found", "There is no such deposit.");
      },
    ],
  ];
}
