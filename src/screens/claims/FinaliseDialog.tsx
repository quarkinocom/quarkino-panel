"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/components/ui/toast";
import { isAppError } from "@/lib/api/app-error";
import { transitionClaim } from "@/lib/api/generated/quarkino-operations";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { usePage } from "@/lib/pages/PageProvider";

import { MOVES, type Claim } from "./claims";

/**
 * Finalising refunds the customer, and the server does not guard against doing it twice.
 * So a press that got no answer at all is never offered again from here: the return is
 * read again first, and the button comes back only if the return is still to be finalised.
 */
export function FinaliseDialog({ record, onClose }: CustomDialogProps) {
  const claim = record as Pick<Claim, "id" | "claimNumber">;
  const { perform, reading, t, tools } = usePage();
  const tPages = useTranslations("pages");
  const toast = useToast();
  const [notify, setNotify] = React.useState(true);
  const labelId = React.useId();
  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      tone="danger"
      title={t("dialogs.finalise.title", { name: claim.claimNumber })}
      description={t("dialogs.finalise.callout.body")}
      confirmLabel={t("dialogs.finalise.confirm.label")}
      cancelLabel={tPages("cancel")}
      onConfirm={async () => {
        try {
          await perform(transitionClaim, {
            params: { id: claim.id },
            body: { toStateKey: MOVES.finalised, notifyUser: notify },
          });
        } catch (error) {
          // A refusal says what is wrong and nothing was done. No answer says nothing.
          if (isAppError(error) && error.status !== 0) throw error;
          toast({ title: reading.words("finalise-lost"), variant: "error" });
          tools.refresh();
          onClose();
          return;
        }
        toast({ title: t("dialogs.finalise.toast"), variant: "success" });
        tools.refresh();
        onClose();
      }}
    >
      <div className="flex items-center gap-3">
        <Switch checked={notify} onCheckedChange={setNotify} aria-labelledby={labelId} />
        <span id={labelId} className="text-theme-sm text-foreground">
          {t("dialogs.finalise.fields.notify.label")}
        </span>
      </div>
    </ConfirmDialog>
  );
}
