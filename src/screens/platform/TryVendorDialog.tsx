"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { CopyableValue } from "@/components/ui/copyable-value";
import { Modal, ModalBody, ModalFooter, ModalHeader } from "@/components/ui/modal";
import { isAppError, type AppError } from "@/lib/api/app-error";
import { verifyAutomationProvider } from "@/lib/api/generated/quarkino-operations";
import type { Answer } from "@/lib/api/shapes";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { usePage } from "@/lib/pages/PageProvider";

import type { Vendor } from "./vendors";

type Tried = Answer<"verifyAutomationProvider">;

/**
 * Tries an account with the smallest request of its kind, on or off, having said
 * that it may cost something. What came of it stays on the screen: the answer is
 * a 200 whether it worked or not.
 */
export function TryVendorDialog({ record, onClose }: CustomDialogProps) {
  const { id, name } = record as Vendor;
  const { perform, reading, t } = usePage();
  const { words } = reading;
  const tPages = useTranslations("pages");
  const [busy, setBusy] = React.useState(false);
  const [tried, setTried] = React.useState<Tried>();
  const [refused, setRefused] = React.useState<AppError>();

  const ask = async () => {
    setBusy(true);
    setTried(undefined);
    setRefused(undefined);
    try {
      setTried((await perform(verifyAutomationProvider, { params: { id } })) as Tried);
    } catch (error) {
      if (!isAppError(error)) throw error;
      setRefused(error);
    } finally {
      setBusy(false);
    }
  };

  const billed = tried && words(tried.billed ? "try-billed" : "try-not-billed");
  return (
    <Modal isOpen onClose={onClose} layout="sections">
      <ModalHeader title={t("dialogs.vendorTry.title", { name })} />
      <ModalBody className="flex flex-col gap-4">
        <p className="text-theme-sm text-foreground-muted leading-prose">
          {t("dialogs.vendorTry.body")}
        </p>
        <div aria-live="polite" className="flex flex-col gap-3 empty:hidden">
          {refused && (
            <Alert variant="danger" title={words("try-failed")} message={refused.message} />
          )}
          {tried && (
            <Alert
              variant={tried.ok ? "success" : tried.blockedBy ? "warning" : "danger"}
              title={words(
                tried.ok ? "try-worked" : tried.blockedBy ? "try-blocked" : "try-failed",
              )}
              message={[tried.ok ? null : tried.error, billed].filter(Boolean).join(" ")}
            />
          )}
          {tried?.correlationId && (
            <div className="text-theme-sm flex flex-wrap items-center gap-2">
              <span className="text-foreground-muted">{words("try-trace")}</span>
              <CopyableValue
                value={tried.correlationId}
                copyLabel={words("copy")}
                copiedLabel={words("copied")}
              />
            </div>
          )}
        </div>
      </ModalBody>
      <ModalFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          {tPages("close")}
        </Button>
        <Button type="button" loading={busy} onClick={() => void ask()}>
          {words(tried || refused ? "try-again" : "try-now")}
        </Button>
      </ModalFooter>
    </Modal>
  );
}
