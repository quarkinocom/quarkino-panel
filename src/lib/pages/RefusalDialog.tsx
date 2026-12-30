"use client";
import { useTranslations } from "next-intl";
import type * as React from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Modal, ModalBody, ModalFooter } from "@/components/ui/modal";
import type { AppError } from "@/lib/api/app-error";

import { DialogHeading } from "./PageDialogs";
import type { PageDialog } from "./schema";

/** A refusal that is more than a sentence: what the server said, and the way on from it. */
export function RefusalDialog({
  dialog,
  values,
  error,
  children,
  action,
  onClose,
}: {
  dialog: PageDialog;
  values?: Record<string, string | number>;
  error: AppError;
  /** What to do about it. */
  children?: React.ReactNode;
  /** The button beside Close. */
  action?: React.ReactNode;
  onClose: () => void;
}) {
  const t = useTranslations("pages");
  return (
    <Modal isOpen onClose={onClose} layout="sections">
      {/* The server's own sentence stands where the dialog's would. */}
      <DialogHeading dialog={{ ...dialog, body: undefined }} values={values} />
      <ModalBody scroll className="flex flex-col gap-4">
        <Alert variant="warning" title={error.message} />
        {children}
      </ModalBody>
      <ModalFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          {t("close")}
        </Button>
        {action}
      </ModalFooter>
    </Modal>
  );
}
