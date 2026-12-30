"use client";
import { useTranslations } from "next-intl";
import Link from "next/link";
import * as React from "react";

import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Modal, ModalBody, ModalFooter, ModalHeader, ModalMedallion } from "@/components/ui/modal";
import { StatusChip } from "@/components/ui/status-chip";
import { useToast } from "@/components/ui/toast";
import { isAppError, type AppError } from "@/lib/api/app-error";
import { listSettings, rescanMedia } from "@/lib/api/generated/quarkino-operations";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { PageIcon } from "@/lib/pages/icons";
import { Note } from "@/lib/pages/PageDialogs";
import { usePage } from "@/lib/pages/PageProvider";

import { neverChecked, scanChip, type Asset } from "./media";

/** Where checking is switched on. */
const SCAN_SETTINGS = "/system/settings?group=media";

/**
 * Asks the virus scanner about a file once more. The file is served to nobody
 * until the verdict, which one never checked is until now: its question says so.
 *
 * Two refusals leave nothing to send again, and each takes the question's place
 * in the server's words: checking is switched off, or the file has a verdict or
 * waits for one already.
 */
export function RescanDialog({ record, onClose }: CustomDialogProps) {
  const { config, offered, perform, reading, t, tools } = usePage();
  const { words } = reading;
  const tPages = useTranslations("pages");
  const toast = useToast();
  const asset = record as Asset;
  const [refused, setRefused] = React.useState<AppError | null>(null);
  // The question closes itself once it is answered, before the refusal is drawn.
  const ended = React.useRef(false);
  const dialog = config.dialogs[neverChecked(asset) ? "rescanServed" : "rescan"]!;

  if (refused) {
    const off = refused.key === "media.scanning_off";
    const status = refused.details?.status;
    return (
      <Modal isOpen onClose={onClose} layout="sections">
        <ModalHeader
          medallion={
            <ModalMedallion tone="primary">
              <PageIcon name="alert" className="size-6" />
            </ModalMedallion>
          }
          title={words(off ? "rescan-off" : "rescan-not-needed")}
        />
        <ModalBody className="flex flex-col gap-4">
          <Note tone={off ? "warning" : "info"}>{refused.message}</Note>
          {typeof status === "string" && (
            <p className="text-theme-sm text-foreground flex items-center gap-2">
              {words("state-now")}
              <StatusChip tone={scanChip(status, reading).tone}>
                {scanChip(status, reading).label}
              </StatusChip>
            </p>
          )}
        </ModalBody>
        <ModalFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            {tPages("close")}
          </Button>
          {off ? (
            offered(listSettings) && (
              <Button asChild>
                <Link href={SCAN_SETTINGS}>{words("go-settings")}</Link>
              </Button>
            )
          ) : (
            <Button
              type="button"
              onClick={() => {
                tools.refresh();
                onClose();
              }}
            >
              {words("reload")}
            </Button>
          )}
        </ModalFooter>
      </Modal>
    );
  }

  return (
    <ConfirmDialog
      open
      onOpenChange={(next) => {
        if (!next && !ended.current) onClose();
      }}
      icon={<PageIcon name="shieldCheck" />}
      title={t(dialog.title, { name: asset.originalName })}
      description={dialog.body ? t(dialog.body) : ""}
      confirmLabel={t(dialog.confirm.label)}
      cancelLabel={tPages("cancel")}
      onConfirm={async () => {
        try {
          await perform(rescanMedia, { params: { id: asset.id } });
        } catch (error) {
          if (
            isAppError(error) &&
            (error.key === "media.scanning_off" || error.key === "media.rescan_not_needed")
          ) {
            ended.current = true;
            setRefused(error);
            return;
          }
          throw error;
        }
        toast({ title: t(dialog.toast!), variant: "success" });
      }}
    >
      {dialog.callout && <Note tone={dialog.callout.tone}>{t(dialog.callout.body)}</Note>}
    </ConfirmDialog>
  );
}
