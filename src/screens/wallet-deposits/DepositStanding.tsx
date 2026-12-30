"use client";
import Link from "next/link";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { getWallet } from "@/lib/api/generated/quarkino-operations";
import type { Answer } from "@/lib/api/shapes";
import { usePage } from "@/lib/pages/PageProvider";

import { owedOf } from "../wallets/wallet";

/** What became of a deposit whose money went back, above its tabs. */
export function DepositStanding({
  record: deposit,
}: {
  record: Answer<"getWalletDeposit">["deposit"];
}) {
  const { offered, reading } = usePage();
  const { money, words } = reading;
  const owed = owedOf(deposit);
  if (owed > 0) {
    return (
      <Alert
        variant="danger"
        title={words("owed-title", { owed: money(owed, deposit.currencyCode) })}
        message={
          <div className="flex flex-col items-start gap-3">
            <p>{words("owed-body")}</p>
            {offered(getWallet) && (
              <Button asChild size="sm" variant="outline">
                <Link href={`/commerce/wallets/${deposit.walletId}`}>{words("open-wallet")}</Link>
              </Button>
            )}
          </div>
        }
      />
    );
  }
  if (deposit.status === "REVERSED") {
    return <Alert variant="warning" title={words("back-title")} message={words("back-body")} />;
  }
  if (deposit.status === "PAID" && deposit.reversedMinor > 0) {
    return (
      <Alert
        variant="warning"
        title={words("part-title")}
        message={words("part-body", {
          amount: money(deposit.reversedMinor, deposit.currencyCode),
        })}
      />
    );
  }
  return null;
}
