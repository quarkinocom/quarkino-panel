"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { useToast } from "@/components/ui/toast";
import { deleteUser } from "@/lib/api/generated/quarkino-operations";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { usePage } from "@/lib/pages/PageProvider";

import { nameOf, type User } from "./users";

/** Erasing somebody cannot be taken back, so it asks for a word and not for a click. */
export function DeleteUserDialog({ record, onClose }: CustomDialogProps) {
  const user = record as User;
  const { params, perform, reading, t, tools } = usePage();
  const tPages = useTranslations("pages");
  const toast = useToast();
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
        await perform(deleteUser, { params: { id: user.id } });
        toast({ title: t("dialogs.delete.toast"), variant: "success" });
        // On their own page there is nobody left to read.
        if (params.id === user.id) tools.go("list");
      }}
    />
  );
}
