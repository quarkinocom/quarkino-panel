"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { useToast } from "@/components/ui/toast";
import { isAppError, isUnanswered } from "@/lib/api/app-error";
import { decideClaimItem } from "@/lib/api/generated/quarkino-operations";
import type { Body } from "@/lib/api/shapes";
import type { FormValues } from "@/lib/forms/types";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { Note } from "@/lib/pages/PageDialogs";
import { usePage } from "@/lib/pages/PageProvider";

import { DialogForm, takenOver, unsent } from "../orders/DialogForm";
import { itemName, type ClaimItem } from "./claims";
import { decisionFields } from "./decision-fields";

/** A colleague decided the same item the moment before. */
const TAKEN = "claim.item_already_decided";

/** What is sent of what was typed: no more accepted than was asked for. */
const sent = (item: ClaimItem, values: FormValues): Body<"decideClaimItem"> => {
  const why = typeof values.rejectedReason === "string" ? values.rejectedReason.trim() : "";
  const count = Number(values.acceptedQty);
  const accepted = values.outcome !== "REJECTED";
  return {
    claimItemId: item.id,
    outcome: accepted ? "ACCEPTED" : "REJECTED",
    ...(accepted && {
      acceptedQty:
        Number.isInteger(count) && count > 0
          ? Math.min(count, item.requestedQty)
          : item.requestedQty,
    }),
    ...(why && { rejectedReason: why }),
  };
};

/**
 * What becomes of one item. It is made once and never changed, so it is asked
 * about again before it is sent.
 */
export function DecideDialog({ record, onClose }: CustomDialogProps) {
  const item = record as ClaimItem;
  const { params, perform, reading, t, tools } = usePage();
  const { words } = reading;
  const tPages = useTranslations("pages");
  const toast = useToast();
  const [typed, setTyped] = React.useState<FormValues>();
  const [asked, setAsked] = React.useState<Body<"decideClaimItem">>();
  const [taken, setTaken] = React.useState<string>();
  const [silent, setSilent] = React.useState(false);
  const name = itemName(item);

  if (asked && taken === undefined) {
    return (
      <ConfirmDialog
        open
        onOpenChange={(open) => {
          if (open) return;
          // Nobody knows what became of it: another choice would be another decision.
          if (silent) onClose();
          else setAsked(undefined);
        }}
        title={t("dialogs.decideSure.title", { name })}
        description={
          <>
            {asked.outcome === "ACCEPTED"
              ? words("sure-accept", { count: asked.acceptedQty ?? 0, total: item.requestedQty })
              : words("sure-reject")}{" "}
            {t("dialogs.decideSure.body")}
          </>
        }
        confirmLabel={t("dialogs.decideSure.confirm.label")}
        cancelLabel={tPages("cancel")}
        onConfirm={async () => {
          try {
            await perform(decideClaimItem, { params: { id: params.id ?? "" }, body: asked });
          } catch (error) {
            setSilent(isUnanswered(error));
            tools.refresh();
            if (isAppError(error) && error.key === TAKEN) {
              setTaken(error.message);
              return takenOver();
            }
            throw error;
          }
          toast({ title: t("dialogs.decideSure.toast"), variant: "success" });
          onClose();
        }}
      >
        {silent && <Note tone="warning">{words("decision-unanswered")}</Note>}
      </ConfirmDialog>
    );
  }
  return (
    <DialogForm
      id="decide"
      values={{ name }}
      bindings={decisionFields}
      initial={typed ?? { outcome: "ACCEPTED", acceptedQty: item.requestedQty }}
      onClose={onClose}
      instead={taken === undefined ? undefined : <Note tone="info">{taken}</Note>}
      onSubmit={async (values) => {
        const next = sent(item, values);
        if (next.outcome === "REJECTED" && !next.rejectedReason)
          throw unsent(words("reason-needed"));
        setTyped(values);
        setAsked(next);
        return takenOver();
      }}
    />
  );
}
