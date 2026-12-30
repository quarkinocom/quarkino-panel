"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { useToast } from "@/components/ui/toast";
import type { AppError } from "@/lib/api/app-error";
import { deleteUser } from "@/lib/api/generated/quarkino-operations";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { usePage } from "@/lib/pages/PageProvider";

import { takenOver } from "../orders/DialogForm";
import { leavesNoAdministrator, NoAdministrator } from "./no-administrator";
import { nameOf, type User } from "./users";

/** Erasing somebody cannot be taken back, so it asks for a word and not for a click. */
export function DeleteUserDialog({ record, onClose }: CustomDialogProps) {
  const user = record as User;
  const { params, perform, reading, t, tools } = usePage();
  const tPages = useTranslations("pages");
  const toast = useToast();
  const [refused, setRefused] = React.useState<AppError>();
  if (refused) return <NoAdministrator error={refused} onClose={onClose} />;
  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      tone="danger"
      title={t("dialogs.delete.title", { name: nameOf(user) || reading.words("no-name") })}
      description={t("dialogs.delete.body")}
      confirmLabel={t("dialogs.delete.confirm.label")}
      cancelLabel={tPages("cancel")}
      // The operator's own word, and the Latin one that every panel has asked for.
      typed={reading.words("delete-word")}
      typedAlso={["DELETE"]}
      onConfirm={async () => {
        try {
          await perform(deleteUser, {
            params: { id: user.id },
            // On their own page there is nobody left to read.
            leaves: params.id === user.id,
          });
        } catch (error) {
          if (!leavesNoAdministrator(error)) throw error;
          setRefused(error);
          return takenOver();
        }
        toast({ title: t("dialogs.delete.toast"), variant: "success" });
        if (params.id === user.id) tools.go("list");
      }}
    />
  );
}
