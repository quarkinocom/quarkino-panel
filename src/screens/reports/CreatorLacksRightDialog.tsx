"use client";
import { useTranslations } from "next-intl";
import Link from "next/link";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { Modal, ModalBody, ModalFooter } from "@/components/ui/modal";
import { createReportSchedule } from "@/lib/api/generated/quarkino-operations";
import type { ActionRefused, CustomDialogProps } from "@/lib/pages/binding";
import { DialogHeading } from "@/lib/pages/PageDialogs";
import { usePage } from "@/lib/pages/PageProvider";

import type { Schedule } from "./reports";

/** A schedule runs as whoever made it: one whose maker lost the right is made anew, not switched on. */
export function CreatorLacksRightDialog({ record: opened, onClose }: CustomDialogProps) {
  const { reason, record } = opened as ActionRefused<Schedule>;
  const { config, offered, t, viewHref } = usePage();
  const tPages = useTranslations("pages");
  const report = record.reportKey ? `?${new URLSearchParams({ report: record.reportKey })}` : "";
  return (
    <Modal isOpen onClose={onClose} layout="sections">
      <DialogHeading
        dialog={{ ...config.dialogs.creatorLacksRight!, body: undefined }}
        values={{ name: record.name ?? "" }}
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
        {offered(createReportSchedule) && (
          <Button asChild>
            <Link href={`${viewHref("schedForm")}${report}`}>
              {t("dialogs.creatorLacksRight.confirm.label")}
            </Link>
          </Button>
        )}
      </ModalFooter>
    </Modal>
  );
}
