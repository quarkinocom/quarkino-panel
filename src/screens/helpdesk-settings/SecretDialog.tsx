"use client";
import { SecretOnce } from "@/components/ui/secret-once";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { usePage } from "@/lib/pages/PageProvider";

/** The signing secret, the one time it exists outside the server. It is kept nowhere else. */
export function SecretDialog({ record, onClose }: CustomDialogProps) {
  const { t, tools } = usePage();
  return (
    <SecretOnce
      secret={typeof record === "string" ? record : null}
      title={t("dialogs.secret.title")}
      onDone={() => {
        onClose();
        tools.refresh();
      }}
    />
  );
}
