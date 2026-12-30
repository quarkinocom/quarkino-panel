"use client";
import Link from "next/link";
import { useTranslations } from "next-intl";
import * as React from "react";

import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Modal, ModalBody, ModalFooter } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { isAppError } from "@/lib/api/app-error";
import {
  createExportSchedule,
  listExportDestinations,
  updateExportSchedule,
} from "@/lib/api/generated/quarkino-operations";
import type { Body, Row } from "@/lib/api/shapes";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { DialogHeading, Note } from "@/lib/pages/PageDialogs";
import { usePage } from "@/lib/pages/PageProvider";

const LACKS_RIGHT = "transfer.schedule.creator_lacks_right";

/**
 * Switches a schedule on or off. It runs with its maker's rights, so one whose
 * maker has lost them is refused, and the way on is to make a new one.
 */
export function ToggleScheduleDialog({ record, onClose }: CustomDialogProps) {
  const { id, isEnabled, name = "" } = record as Row<"listExportSchedules", "schedules">;
  const { config, offered, perform, reading, t, viewHref } = usePage();
  const tPages = useTranslations("pages");
  const toast = useToast();
  const [reason, setReason] = React.useState<string | null>(null);

  if (reason !== null) {
    return (
      <Modal isOpen onClose={onClose} layout="sections">
        <DialogHeading
          dialog={{ ...config.dialogs.creatorLacksRight!, body: undefined }}
          values={{ name }}
        />
        <ModalBody>
          <p className="text-theme-sm text-foreground leading-prose">
            {t("dialogs.creatorLacksRight.body", { reason })}
          </p>
        </ModalBody>
        <ModalFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            {tPages("close")}
          </Button>
          {offered(createExportSchedule) && (
            <Button asChild>
              <Link href={viewHref("schedForm")}>
                {t("dialogs.creatorLacksRight.confirm.label")}
              </Link>
            </Button>
          )}
        </ModalFooter>
      </Modal>
    );
  }
  const action = reading.words(isEnabled ? "switch-off" : "switch-on");
  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={t("dialogs.schedToggle.title", { action, name })}
      description={t("dialogs.schedToggle.body")}
      confirmLabel={action}
      cancelLabel={tPages("cancel")}
      onConfirm={async () => {
        try {
          await perform(updateExportSchedule, {
            params: { id: id! },
            body: { isEnabled: !isEnabled } satisfies Body<"updateExportSchedule">,
          });
        } catch (error) {
          if (!isAppError(error) || error.key !== LACKS_RIGHT) throw error;
          setReason(error.message);
          return new Promise<never>(() => {});
        }
        toast({ title: t("dialogs.schedToggle.toast"), variant: "success" });
      }}
    />
  );
}

/** Beside the new schedule: whose rights it runs with, and what is missing where no destination can be picked. */
export function ScheduleNote() {
  const { offered, reading, t } = usePage();
  return (
    <div className="flex flex-col gap-4">
      {!offered(listExportDestinations) && (
        <Note tone="warning">{reading.words("no-destinations")}</Note>
      )}
      <Note tone="info">{t("views.schedForm.side.callout.body")}</Note>
    </div>
  );
}
