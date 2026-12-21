"use client";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { CopyButton } from "@/components/ui/copy-button";
import { Modal, ModalBody, ModalFooter } from "@/components/ui/modal";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { DialogHeading, Note } from "@/lib/pages/PageDialogs";
import { usePage } from "@/lib/pages/PageProvider";

/**
 * The codes, the one time they exist outside the server. Nothing closes this
 * but saying they are kept: a stray Escape would lose them for good.
 */
export function RecoveryCodesDialog({ record, onClose }: CustomDialogProps) {
  const { config, reading, t } = usePage();
  const { words } = reading;
  const dialog = config.dialogs.codes!;
  const codes = Array.isArray(record) ? (record as string[]) : [];

  return (
    <Modal isOpen onClose={() => {}} dismissible={false} layout="sections">
      <DialogHeading dialog={dialog} />
      <ModalBody className="flex flex-col gap-4">
        <ul
          aria-label={words("codes-list")}
          dir="ltr"
          translate="no"
          className="border-border bg-surface-sunken rounded-panel text-theme-sm text-foreground grid grid-cols-2 gap-2 border p-4 font-mono"
        >
          {codes.map((code) => (
            <li key={code}>{code}</li>
          ))}
        </ul>
        {dialog.callout && <Note tone={dialog.callout.tone}>{t(dialog.callout.body)}</Note>}
      </ModalBody>
      <ModalFooter>
        <CopyButton value={() => codes.join("\n")} variant="outline" copiedLabel={words("copied")}>
          {words("copy")}
        </CopyButton>
        <Button type="button" onClick={onClose}>
          {t(dialog.confirm.label)}
        </Button>
      </ModalFooter>
    </Modal>
  );
}
