import type { AppError } from "@/lib/api/app-error";
import {
  listContentTypes,
  listOrders,
  listPaymentTransactions,
  listRefundAttempts,
  listWalletDeposits,
  listWalletTopUpProducts,
  listWallets,
} from "@/lib/api/generated/quarkino-operations";
import type { Operation } from "@/lib/api/operations";
import type { Lead, Reading } from "@/lib/pages/binding";

const IN_USE = "currency.in_use";

/** The uses that have a page here. The default currency and a membership's charges have none. */
const PAGES: Readonly<Record<string, readonly [operation: Operation, href: string]>> = {
  orders: [listOrders, "/commerce/orders"],
  contentType: [listContentTypes, "/content/types"],
  orderRefundAttempts: [listRefundAttempts, "/commerce/refund-attempts"],
  paymentTransactions: [listPaymentTransactions, "/commerce/payment-transactions"],
  wallets: [listWallets, "/commerce/wallets"],
  walletDeposits: [listWalletDeposits, "/commerce/wallet-deposits"],
  walletTopUpProducts: [listWalletTopUpProducts, "/commerce/wallet-top-up-products"],
};

/** The pages of what keeps a currency on, with how many of each the server counted. */
export function usesOf({ details, key }: AppError, { words }: Reading): Lead[] {
  const uses = key === IN_USE ? details?.uses : undefined;
  if (!Array.isArray(uses)) return [];
  return (uses as { use?: unknown; count?: unknown }[]).flatMap(({ count, use }) => {
    const page = typeof use === "string" && Object.hasOwn(PAGES, use) ? PAGES[use] : undefined;
    return page && typeof count === "number"
      ? [{ operation: page[0], href: page[1], label: words(`use.${String(use)}`, { count }) }]
      : [];
  });
}
