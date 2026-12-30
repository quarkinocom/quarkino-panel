"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { FormField } from "@/components/ui/form-field";
import { NumberInput } from "@/components/ui/number-input";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { useToast } from "@/components/ui/toast";
import { adjustWallet } from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body } from "@/lib/api/shapes";
import { majorToMinorUnits } from "@/lib/format";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { PageIcon } from "@/lib/pages/icons";
import { usePage } from "@/lib/pages/PageProvider";

type Wallet = Answer<"getWallet">["wallet"];
type Direction = Body<"adjustWallet">["direction"];

/**
 * A credit or a debit by hand. What will be recorded is said in the dialog's own
 * words, with the amount in the wallet's currency and the wallet's name, before it
 * can be sent; and it is sent once: the same adjustment keeps its key, so a second press
 * or a retry cannot record it twice. A changed amount is another adjustment, with another
 * key, or the server would answer it with the first one.
 */
export function AdjustDialog({ record, onClose }: CustomDialogProps) {
  const wallet = record as Wallet;
  const { perform, reading, t } = usePage();
  const tPages = useTranslations("pages");
  const toast = useToast();
  const keys = React.useRef(new Map<string, string>());
  const [direction, setDirection] = React.useState<Direction>("CREDIT");
  const [typed, setTyped] = React.useState<number | null>(null);

  const minor = typed === null ? 0 : majorToMinorUnits(typed, wallet.currencyCode);
  const summary =
    minor >= 1
      ? reading.words(direction === "CREDIT" ? "adjust-credit" : "adjust-debit", {
          amount: reading.money(minor, wallet.currencyCode),
          name: wallet.title,
        })
      : t("dialogs.adjust.title", { name: wallet.title });

  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      icon={<PageIcon name="coins" className="size-6" />}
      title={t("dialogs.adjust.title", { name: wallet.title })}
      description={
        <>
          <strong>{summary}</strong> {reading.words("adjust-recorded")}
        </>
      }
      confirmLabel={t("dialogs.adjust.confirm.label")}
      cancelLabel={tPages("cancel")}
      reason={{ label: t("dialogs.adjust.fields.reason.label"), required: true }}
      disabled={minor < 1}
      onConfirm={async (reason) => {
        const given = { direction, amountMinor: minor, reason: (reason ?? "").trim() };
        const asked = JSON.stringify(given);
        const idempotencyKey = keys.current.get(asked) ?? crypto.randomUUID();
        keys.current.set(asked, idempotencyKey);
        // The body names the attempt too, and the server holds the two to one value.
        const body: Body<"adjustWallet"> = { ...given, idempotencyKey };
        await perform(adjustWallet, { params: { id: wallet.id }, body, idempotencyKey });
        toast({ title: t("dialogs.adjust.toast"), variant: "success" });
      }}
    >
      <FormField label={t("dialogs.adjust.fields.dir.label")}>
        <RadioGroup
          value={direction}
          onValueChange={(next) => setDirection(next as Direction)}
          orientation="vertical"
        >
          <RadioGroupItem value="CREDIT" appearance="card">
            {t("dialogs.adjust.fields.dir.options.credit.label")}
          </RadioGroupItem>
          <RadioGroupItem value="DEBIT" appearance="card">
            {t("dialogs.adjust.fields.dir.options.debit.label")}
            <span className="text-theme-sm text-foreground-muted block">
              {t("dialogs.adjust.fields.dir.options.debit.description", {
                available: reading.money(wallet.availableMinor, wallet.currencyCode),
              })}
            </span>
          </RadioGroupItem>
        </RadioGroup>
      </FormField>
      <FormField label={t("dialogs.adjust.fields.amt.label")} required>
        <NumberInput
          value={typed}
          onChange={setTyped}
          min={0}
          controls={false}
          unit={wallet.currencyCode}
        />
      </FormField>
    </ConfirmDialog>
  );
}
