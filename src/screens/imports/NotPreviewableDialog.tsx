"use client";
import { useTranslations } from "next-intl";
import Link from "next/link";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { Modal, ModalBody, ModalFooter } from "@/components/ui/modal";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { DialogHeading } from "@/lib/pages/PageDialogs";
import { usePage } from "@/lib/pages/PageProvider";

/** A job that is running or has written records is not checked again; its file can be sent again. */
export function NotPreviewableDialog({ record, onClose }: CustomDialogProps) {
  const { again, message } = record as { again: string; message: string };
  const { config, t } = usePage();
  const tPages = useTranslations("pages");
  return (
    <Modal isOpen onClose={onClose} layout="sections">
      <DialogHeading dialog={{ ...config.dialogs.notPreviewable!, body: undefined }} />
      <ModalBody>
        <p className="text-theme-sm text-foreground leading-prose">{message}</p>
      </ModalBody>
      <ModalFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          {tPages("close")}
        </Button>
        <Button asChild>
          <Link href={again} onClick={onClose}>
            {t("dialogs.notPreviewable.confirm.label")}
          </Link>
        </Button>
      </ModalFooter>
    </Modal>
  );
}
