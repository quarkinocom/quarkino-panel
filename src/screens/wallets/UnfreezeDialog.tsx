"use client";
import { useTranslations } from "next-intl";
import Link from "next/link";

import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { FactList } from "@/components/ui/fact-list";
import { useToast } from "@/components/ui/toast";
import { setWalletStatus } from "@/lib/api/generated/quarkino-operations";
import type { Body } from "@/lib/api/shapes";
import { formatDateTime } from "@/lib/format";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { Note } from "@/lib/pages/PageDialogs";
import { usePage } from "@/lib/pages/PageProvider";

import { useOwed } from "./useOwed";
import { depositHref, type Wallet } from "./wallet";

/** Says who froze the wallet and why, and what is still owed, before it is opened again. */
export function UnfreezeDialog({ record, onClose }: CustomDialogProps) {
  const wallet = record as Wallet;
  const { perform, reading, t } = usePage();
  const { locale, words } = reading;
  const tPages = useTranslations("pages");
  const toast = useToast();
  const { bySystem, depositId, owed } = useOwed(wallet);
  const { freeze } = wallet;
  const missingReason = tPages("not-set");
  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      tone={bySystem ? "danger" : undefined}
      title={
        owed
          ? t("dialogs.unfreezeOwed.title", { owed })
          : t("dialogs.unfreeze.title", { name: wallet.title })
      }
      description={t(bySystem ? "dialogs.unfreezeOwed.body" : "dialogs.unfreeze.body")}
      confirmLabel={t("dialogs.unfreeze.confirm.label")}
      cancelLabel={tPages("cancel")}
      onConfirm={async () => {
        await perform(setWalletStatus, {
          params: { id: wallet.id },
          body: { status: "ACTIVE" } satisfies Body<"setWalletStatus">,
        });
        toast({ title: t("dialogs.unfreeze.toast"), variant: "success" });
      }}
    >
      {freeze ? (
        <FactList
          layout="aligned"
          items={[
            {
              id: "by",
              label: words("frozen-by"),
              value: freeze.by?.displayName ?? words("system"),
              missingReason,
            },
            {
              id: "at",
              label: words("frozen-at"),
              value: formatDateTime(freeze.at, { locale }),
              missingReason,
            },
            ...(freeze.reason
              ? [{ id: "why", label: words("frozen-why"), value: freeze.reason, missingReason }]
              : []),
          ]}
        />
      ) : (
        <Note tone="info">{words("froze-kept-nothing")}</Note>
      )}
      {bySystem && (
        <Note tone="warning">
          {t("dialogs.unfreezeOwed.callout.body")}
          {depositId && (
            <Button asChild size="sm" variant="outline" className="mt-3 flex w-fit">
              <Link href={depositHref(depositId)}>{words("open-deposit")}</Link>
            </Button>
          )}
        </Note>
      )}
    </ConfirmDialog>
  );
}
