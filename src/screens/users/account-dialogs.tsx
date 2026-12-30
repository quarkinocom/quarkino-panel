"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { useToast } from "@/components/ui/toast";
import type { AppError } from "@/lib/api/app-error";
import { changeUserRole, deactivateUser } from "@/lib/api/generated/quarkino-operations";
import type { Operation } from "@/lib/api/operations";
import type { Body } from "@/lib/api/shapes";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { PageIcon } from "@/lib/pages/icons";
import { usePage } from "@/lib/pages/PageProvider";

import { takenOver } from "../orders/DialogForm";
import { leavesNoAdministrator, NoAdministrator } from "./no-administrator";
import { nameOf, type User } from "./users";

/** A question about one account, whose refusal may name the organisations it would leave alone. */
function AccountDialog({
  id,
  record,
  onClose,
  operation,
  body,
}: CustomDialogProps & { id: "deactivate" | "demote"; operation: Operation; body?: unknown }) {
  const user = record as User;
  const { config, perform, reading, t } = usePage();
  const tPages = useTranslations("pages");
  const toast = useToast();
  const [refused, setRefused] = React.useState<AppError>();
  const dialog = config.dialogs[id]!;
  const name = nameOf(user) || reading.words("no-name");
  if (refused) return <NoAdministrator error={refused} onClose={onClose} />;
  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      tone="danger"
      icon={dialog.icon && <PageIcon name={dialog.icon} className="size-6" />}
      title={t(dialog.title, { name })}
      description={
        <>
          {dialog.body && t(dialog.body, { name })}
          {dialog.callout && (
            <span className="text-foreground mt-3 block">{t(dialog.callout.body)}</span>
          )}
        </>
      }
      confirmLabel={t(dialog.confirm.label)}
      cancelLabel={tPages("cancel")}
      onConfirm={async () => {
        try {
          await perform(operation, { params: { id: user.id }, body });
        } catch (error) {
          if (!leavesNoAdministrator(error)) throw error;
          setRefused(error);
          return takenOver();
        }
        toast({ title: t(dialog.toast ?? dialog.confirm.label), variant: "success" });
      }}
    />
  );
}

export const DeactivateDialog = (props: CustomDialogProps) => (
  <AccountDialog {...props} id="deactivate" operation={deactivateUser} />
);

const CUSTOMER: Body<"changeUserRole"> = { role: "CUSTOMER" };

/** The roles are kept, and come back the day the account is made an admin again. */
export const DemoteDialog = (props: CustomDialogProps) => (
  <AccountDialog {...props} id="demote" operation={changeUserRole} body={CUSTOMER} />
);
