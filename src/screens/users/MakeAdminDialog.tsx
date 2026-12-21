"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { FormField } from "@/components/ui/form-field";
import { PasswordInput } from "@/components/ui/password-input";
import { useToast } from "@/components/ui/toast";
import { changeUserRole } from "@/lib/api/generated/quarkino-operations";
import type { Body } from "@/lib/api/shapes";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { PageIcon } from "@/lib/pages/icons";
import { usePage } from "@/lib/pages/PageProvider";

import { nameOf, type User } from "./users";

const SHORTEST = 8;

/**
 * An admin signs in with a password and a customer may have none, so the server
 * refuses the change without one. The design's dialog only asks "are you sure".
 */
export function MakeAdminDialog({ record, onClose }: CustomDialogProps) {
  const user = record as User;
  const { perform, reading, t } = usePage();
  const tPages = useTranslations("pages");
  const toast = useToast();
  const [password, setPassword] = React.useState("");
  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      icon={<PageIcon name="shieldCheck" className="size-6" />}
      title={t("dialogs.role.title", { name: nameOf(user) || reading.words("no-name") })}
      description={t("dialogs.role.body")}
      confirmLabel={t("dialogs.role.confirm.label")}
      cancelLabel={tPages("cancel")}
      disabled={password.length < SHORTEST}
      onConfirm={async () => {
        const body: Body<"changeUserRole"> = { role: "ADMIN", password };
        await perform(changeUserRole, { params: { id: user.id }, body });
        toast({ title: t("dialogs.role.toast"), variant: "success" });
      }}
    >
      <FormField
        label={reading.words("password")}
        description={reading.words("password-help")}
        required
      >
        <PasswordInput
          value={password}
          autoComplete="new-password"
          onChange={(event) => setPassword(event.target.value)}
        />
      </FormField>
    </ConfirmDialog>
  );
}
