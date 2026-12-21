"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { useToast } from "@/components/ui/toast";
import { resolveRefundAttempt } from "@/lib/api/generated/quarkino-operations";
import type { Body } from "@/lib/api/shapes";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { PageIcon } from "@/lib/pages/icons";
import { usePage } from "@/lib/pages/PageProvider";

import type { Attempt } from "./attempt";

type Outcome = Body<"resolveRefundAttempt">["outcome"];

/**
 * What the gateway's own statement showed, recorded for a refund it never answered.
 * Final, so the question names the amount and the order, and the choice is made
 * before the button can be pressed. Nothing is sent twice: the button waits.
 */
export function ResolveDialog({ record, onClose }: CustomDialogProps) {
  const attempt = record as Attempt;
  const { perform, reading, t } = usePage();
  const tPages = useTranslations("pages");
  const toast = useToast();
  const [outcome, setOutcome] = React.useState<Outcome | null>(null);
  const [ref, setRef] = React.useState("");
  const { words } = reading;
  const question =
    outcome === null
      ? words("pick-outcome")
      : words(outcome === "SUCCEEDED" ? "resolve-succeeded" : "resolve-failed", {
          amount: reading.money(attempt.amountMinor, attempt.currency),
          order: attempt.orderNumber,
        });
  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      tone="danger"
      icon={<PageIcon name="check" className="size-6" />}
      title={t("dialogs.resolve.title", { name: attempt.orderNumber })}
      description={
        <>
          <strong>{question}</strong> {words("resolve-warning")}
        </>
      }
      confirmLabel={t("dialogs.resolve.confirm.label")}
      cancelLabel={tPages("cancel")}
      reason={{ label: t("dialogs.resolve.fields.note.label"), required: true }}
      disabled={outcome === null}
      onConfirm={async (note) => {
        if (outcome === null) return;
        const body: Body<"resolveRefundAttempt"> = {
          outcome,
          note: (note ?? "").trim(),
          ...(ref.trim() ? { refundRef: ref.trim() } : {}),
        };
        await perform(resolveRefundAttempt, { params: { id: attempt.id }, body });
        toast({ title: t("dialogs.resolve.toast"), variant: "success" });
      }}
    >
      <FormField label={t("dialogs.resolve.fields.outcome.label")} required>
        <RadioGroup
          value={outcome ?? ""}
          onValueChange={(next) => setOutcome(next as Outcome)}
          orientation="vertical"
        >
          <RadioGroupItem value="SUCCEEDED" appearance="card">
            {t("dialogs.resolve.fields.outcome.options.the-money-went-back-succeeded.label")}
          </RadioGroupItem>
          <RadioGroupItem value="FAILED" appearance="card">
            {t("dialogs.resolve.fields.outcome.options.it-did-not-go-back-failed.label")}
          </RadioGroupItem>
        </RadioGroup>
      </FormField>
      <FormField label={t("dialogs.resolve.fields.ref.label")}>
        <Input dir="ltr" value={ref} onChange={(event) => setRef(event.target.value)} />
      </FormField>
    </ConfirmDialog>
  );
}
