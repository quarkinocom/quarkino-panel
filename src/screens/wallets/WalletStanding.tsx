"use client";
import Link from "next/link";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { formatDateTime } from "@/lib/format";
import { usePage } from "@/lib/pages/PageProvider";

import { useOwed } from "./useOwed";
import { depositHref, frozen, type Wallet } from "./wallet";

/** What the technical contact runs on the server: it lists such wallets, and repairs them. */
const RECONCILE = "npm run wallet:reconcile";

/** Why a wallet's money does not move, above its tabs. */
export function WalletStanding({ record: wallet }: { record: Wallet }) {
  const { reading } = usePage();
  const { locale, words } = reading;
  const { bySystem, depositId, owed } = useOwed(wallet);
  const { freeze } = wallet;

  return (
    <div className="flex flex-col gap-3 empty:hidden">
      {wallet.drifted && (
        <Alert
          variant="danger"
          title={words("drift-title")}
          message={
            <>
              {words("drift-body")} <code dir="ltr">{RECONCILE}</code>
            </>
          }
        />
      )}
      {frozen(wallet) && (
        <Alert
          variant={bySystem ? "danger" : "warning"}
          title={
            freeze
              ? freeze.by
                ? words("froze", { name: freeze.by.displayName })
                : words("froze-system")
              : words("froze-unknown")
          }
          message={
            <div className="flex flex-col items-start gap-3">
              <p>
                {freeze
                  ? [
                      formatDateTime(freeze.at, { locale }),
                      freeze.reason && words("froze-reason", { reason: freeze.reason }),
                      bySystem && (owed ? words("owed", { owed }) : words("owed-unread")),
                    ]
                      .filter(Boolean)
                      .join(" · ")
                  : words("froze-kept-nothing")}
              </p>
              {depositId && (
                <Button asChild size="sm" variant="outline">
                  <Link href={depositHref(depositId)}>{words("open-deposit")}</Link>
                </Button>
              )}
            </div>
          }
        />
      )}
    </div>
  );
}
