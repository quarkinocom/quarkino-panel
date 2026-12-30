"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { FactList } from "@/components/ui/fact-list";
import { FormField } from "@/components/ui/form-field";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import { isUnanswered } from "@/lib/api/app-error";
import { getClaim, transitionClaim } from "@/lib/api/generated/quarkino-operations";
import type { Answer } from "@/lib/api/shapes";
import type { CustomDialogProps, RecordSource } from "@/lib/pages/binding";
import { Note } from "@/lib/pages/PageDialogs";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import { gatewaySilent } from "../orders/money-back";
import { MOVES, type Claim } from "./claims";
import { backFacts } from "./RefundIfAccepted";

/**
 * Finalising refunds the customer. A press that got no answer may be made again:
 * it goes under the same key, and the server answers with what became of the
 * first, so the customer is refunded once.
 */
export function FinaliseDialog({ record, onClose }: CustomDialogProps) {
  const { id, claimNumber } = record as Pick<Claim, "id" | "claimNumber">;
  const { perform, reading, t, tools } = usePage();
  const tPages = useTranslations("pages");
  const toast = useToast();
  const [notify, setNotify] = React.useState(true);
  const [note, setNote] = React.useState("");
  const [silent, setSilent] = React.useState(false);
  const labelId = React.useId();
  // A row of the queue does not say what would go back; the return's own page does.
  const { record: claim } = useRecord<Claim>(
    React.useMemo<RecordSource<Claim>>(
      () => ({
        operation: getClaim,
        params: () => ({ id }),
        pick: (answer: Answer<"getClaim">) => answer.claim,
      }),
      [id],
    ),
  );
  const back = claim?.refundIfAccepted;
  const facts = claim ? backFacts(claim, reading, ["card", "wallet"]) : [];
  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      tone="danger"
      title={t("dialogs.finalise.title", {
        name: claimNumber,
        amount: back && claim.currency ? reading.money(back.totalMinor, claim.currency) : "…",
      })}
      description={t("dialogs.finalise.callout.body")}
      confirmLabel={t("dialogs.finalise.confirm.label")}
      cancelLabel={tPages("cancel")}
      onConfirm={async () => {
        try {
          await perform(transitionClaim, {
            params: { id },
            body: {
              toStateKey: MOVES.finalised,
              notifyUser: notify,
              ...(note.trim() && { note: note.trim() }),
            },
          });
        } catch (error) {
          setSilent(isUnanswered(error));
          // The return is read again, so the page says what became of it.
          tools.refresh();
          if (gatewaySilent(error)) {
            toast({ title: error.message, variant: "warning" });
            onClose();
            return;
          }
          throw error;
        }
        toast({ title: t("dialogs.finalise.toast"), variant: "success" });
        onClose();
      }}
    >
      {silent && <Note tone="warning">{reading.words("finalise-unanswered")}</Note>}
      {facts.length > 0 && <FactList layout="aligned" items={facts} />}
      <div className="flex items-center gap-3">
        {/* Once unanswered, the same request is the one to send again. */}
        <Switch
          checked={notify}
          onCheckedChange={setNotify}
          disabled={silent}
          aria-labelledby={labelId}
        />
        <span id={labelId} className="text-theme-sm text-foreground">
          {t("dialogs.finalise.fields.notify.label")}
        </span>
      </div>
      <FormField
        label={t("dialogs.finalise.fields.note.label")}
        description={t("dialogs.finalise.fields.note.help")}
      >
        <Textarea
          value={note}
          maxLength={1000}
          disabled={silent}
          onChange={(event) => setNote(event.target.value)}
        />
      </FormField>
    </ConfirmDialog>
  );
}
