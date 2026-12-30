"use client";
import { useTranslations } from "next-intl";
import * as React from "react";
import Link from "next/link";

import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { FormField } from "@/components/ui/form-field";
import { NumberInput } from "@/components/ui/number-input";
import { useToast } from "@/components/ui/toast";
import {
  getMembershipPlan,
  getOrder,
  recordCustomerMembershipUsage,
  revokeCustomerMembership,
} from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body } from "@/lib/api/shapes";
import type { CustomDialogProps, RecordSource } from "@/lib/pages/binding";
import { PageIcon } from "@/lib/pages/icons";
import { Note } from "@/lib/pages/PageDialogs";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import type { Membership } from "./groups";

/**
 * Takes from an allowance by hand. The same amount for the same reason keeps its key,
 * so a second press or a retry after a lost answer takes nothing twice.
 */
export function UsageDialog({ record, onClose }: CustomDialogProps) {
  const { id, planId, planKey, planName } = record as Membership;
  const { offered, params, perform, reading, t } = usePage();
  const tPages = useTranslations("pages");
  const toast = useToast();
  const keys = React.useRef(new Map<string, string>());
  const [amount, setAmount] = React.useState<number | null>(1);
  // The membership does not say its allowance; its plan does, to who may read plans.
  const source = React.useMemo<RecordSource<Answer<"getMembershipPlan">["plan"]>>(
    () => ({
      operation: getMembershipPlan,
      params: () => ({ id: planId }),
      pick: ({ plan }: Answer<"getMembershipPlan">) => plan,
    }),
    [planId],
  );
  const { record: plan } = useRecord(offered(getMembershipPlan) ? source : undefined);
  const whole = amount !== null && Number.isInteger(amount) && amount >= 1;
  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      icon={<PageIcon name="edit" className="size-6" />}
      title={t("dialogs.usage.title", { name: planName || planKey })}
      description={t("dialogs.usage.body")}
      confirmLabel={t("dialogs.usage.confirm.label")}
      cancelLabel={tPages("cancel")}
      reason={{ label: t("dialogs.usage.fields.reason.label"), required: true }}
      disabled={!whole}
      onConfirm={async (reason) => {
        const given = { amount: amount!, reason: (reason ?? "").trim() };
        const asked = JSON.stringify(given);
        const idempotencyKey = keys.current.get(asked) ?? crypto.randomUUID();
        keys.current.set(asked, idempotencyKey);
        const { balance } = (await perform(recordCustomerMembershipUsage, {
          params: { userId: params.userId!, subscriptionId: id },
          body: { ...given, idempotencyKey } satisfies Body<"recordCustomerMembershipUsage">,
        })) as Answer<"recordCustomerMembershipUsage">;
        const { allowance, remaining } = balance;
        toast({
          title:
            allowance !== null && remaining !== null
              ? reading.words("used-left", { left: remaining, all: allowance })
              : t("dialogs.usage.toast"),
          variant: "success",
        });
      }}
    >
      <FormField
        label={t("dialogs.usage.fields.amount.label")}
        description={
          plan?.quotaAmount
            ? t("dialogs.usage.fields.amount.help", {
                amount: plan.quotaAmount,
                unit: plan.quotaUnit ?? "",
              })
            : undefined
        }
        required
      >
        <NumberInput value={amount} onChange={setAmount} min={1} step={1} />
      </FormField>
    </ConfirmDialog>
  );
}

/** Ends a membership. One that was bought is not refunded by it, and its order is where that is done. */
export function RevokeDialog({ record, onClose }: CustomDialogProps) {
  const { id, orderId, planKey, planName, source } = record as Membership;
  const { offered, params, perform, reading, t } = usePage();
  const tPages = useTranslations("pages");
  const toast = useToast();
  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      tone="danger"
      title={t("dialogs.revoke.title", { name: planName || planKey })}
      description={t("dialogs.revoke.body")}
      confirmLabel={t("dialogs.revoke.confirm.label")}
      cancelLabel={tPages("cancel")}
      reason={{
        label: t("dialogs.revoke.fields.reason.label"),
        placeholder: t("dialogs.revoke.fields.reason.placeholder"),
        required: true,
      }}
      onConfirm={async (reason) => {
        await perform(revokeCustomerMembership, {
          params: { userId: params.userId!, subscriptionId: id },
          body: { reason: (reason ?? "").trim() } satisfies Body<"revokeCustomerMembership">,
        });
        toast({ title: t("dialogs.revoke.toast"), variant: "success" });
      }}
    >
      {source === "PURCHASED" && (
        <Note tone="warning">
          {t("dialogs.revoke.callout.body")}{" "}
          {orderId && offered(getOrder) && (
            <Link
              href={`/commerce/orders/${encodeURIComponent(orderId)}`}
              className="font-medium underline"
            >
              {reading.words("open-order")}
            </Link>
          )}
        </Note>
      )}
    </ConfirmDialog>
  );
}
