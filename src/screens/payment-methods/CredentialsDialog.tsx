"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { FormField } from "@/components/ui/form-field";
import { PasswordInput } from "@/components/ui/password-input";
import { useToast } from "@/components/ui/toast";
import { updatePaymentMethod } from "@/lib/api/generated/quarkino-operations";
import type { Body, Row } from "@/lib/api/shapes";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { PageIcon } from "@/lib/pages/icons";
import { usePage } from "@/lib/pages/PageProvider";

type Method = Row<"listPaymentMethods", "methods">;

/**
 * One box for each credential the method stores, by the name the server gives it.
 * Only what is typed is sent, and a stored value is never read back, so an empty
 * box keeps what is there.
 */
export function CredentialsDialog({ record, onClose }: CustomDialogProps) {
  const method = record as Method;
  const { perform, reading, t } = usePage();
  const tPages = useTranslations("pages");
  const toast = useToast();
  const names = method.credentialFields ?? [];
  const [typed, setTyped] = React.useState<Record<string, string>>({});
  const filled = Object.fromEntries(Object.entries(typed).filter(([, value]) => value !== ""));

  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      icon={<PageIcon name="key" className="size-6" />}
      title={t("dialogs.credentials.title")}
      description={
        <>
          {reading.words("credentials-intro")}
          <span className="text-foreground mt-3 block">
            {t("dialogs.credentials.callout.body")}
          </span>
        </>
      }
      confirmLabel={t("dialogs.credentials.confirm.label")}
      cancelLabel={tPages("cancel")}
      disabled={Object.keys(filled).length === 0}
      onConfirm={async () => {
        const body: Body<"updatePaymentMethod"> = { credentials: filled };
        await perform(updatePaymentMethod, { params: { id: method.id }, body });
        toast({ title: t("dialogs.credentials.toast"), variant: "success" });
      }}
    >
      {names.length === 0 ? (
        <p className="text-theme-sm text-foreground-muted">{reading.words("credentials-empty")}</p>
      ) : (
        <div className="flex flex-col gap-4">
          {names.map((name) => (
            <FormField key={name} label={name} description={reading.words("credentials-keep")}>
              <PasswordInput
                dir="ltr"
                value={typed[name] ?? ""}
                autoComplete="off"
                onChange={(event) => setTyped({ ...typed, [name]: event.target.value })}
              />
            </FormField>
          ))}
        </div>
      )}
    </ConfirmDialog>
  );
}
