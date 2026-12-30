"use client";
import * as React from "react";

import { getWalletDeposit } from "@/lib/api/generated/quarkino-operations";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import { owedOf, owingDeposit, type Wallet } from "./wallet";

/**
 * What is still owed on a wallet the system froze, in words, and the deposit it
 * is owed on. `owed` is `null` while it is read, and where this role may not read it.
 */
export function useOwed({ freeze }: Pick<Wallet, "freeze">) {
  const { offered, reading } = usePage();
  const depositId = freeze && !freeze.by ? freeze.depositId : null;
  const readable = depositId !== null && offered(getWalletDeposit);
  const { record: deposit } = useRecord(
    React.useMemo(
      () => (readable && depositId ? owingDeposit(depositId) : undefined),
      [readable, depositId],
    ),
  );
  const minor = deposit ? owedOf(deposit) : 0;
  return {
    depositId: readable ? depositId : null,
    bySystem: depositId !== null,
    owed: deposit && minor > 0 ? reading.money(minor, deposit.currencyCode) : null,
  };
}
