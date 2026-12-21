"use client";
import { SecretOnce } from "@/components/ui/secret-once";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { usePage } from "@/lib/pages/PageProvider";

/** What the dialog is opened with: the secret, and where to go once it is stored. */
export interface Issued {
  secret: string;
  /** The subscription to open afterwards, where the page it came from is gone. */
  openId?: string;
}

/**
 * The signing secret, the one time it exists outside the server. It is drawn from what
 * the dialog was opened with and kept nowhere else: not in the address, not in a
 * toast, not in the page's own state, and never read back from the server.
 */
export function SecretDialog({ record, onClose }: CustomDialogProps) {
  const { t, tools } = usePage();
  const issued = record as Issued | undefined;
  return (
    <SecretOnce
      secret={issued?.secret ?? null}
      title={t("dialogs.secret.title")}
      onDone={() => {
        onClose();
        if (issued?.openId) tools.go("detail", { id: issued.openId });
        else tools.refresh();
      }}
    />
  );
}
