"use client";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { CopyButton } from "@/components/ui/copy-button";
import { Modal, ModalBody, ModalFooter } from "@/components/ui/modal";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { DialogHeading, Note } from "@/lib/pages/PageDialogs";
import { usePage } from "@/lib/pages/PageProvider";

/**
 * The key, the one time it exists outside the server. Nothing closes this but
 * saying it was copied: a stray Escape or click outside would lose it for good.
 * It is drawn from what the dialog was opened with and kept nowhere else: not
 * in the address, not in a toast, not in the page's own state.
 */
export function IssuedKeyDialog({ record, onClose }: CustomDialogProps) {
  const { config, reading, t } = usePage();
  const { words } = reading;
  const dialog = config.dialogs.key!;
  const key = typeof record === "string" ? record : "";

  return (
    <Modal isOpen onClose={() => {}} dismissible={false} layout="sections">
      <DialogHeading dialog={dialog} />
      <ModalBody className="flex flex-col gap-4">
        <p
          aria-label={words("key-box")}
          dir="ltr"
          translate="no"
          className="border-border bg-surface-sunken rounded-panel text-theme-sm text-foreground border p-4 font-mono wrap-anywhere select-all"
        >
          {key}
        </p>
        <Note tone="warning">{words("key-callout")}</Note>
      </ModalBody>
      <ModalFooter>
        <CopyButton value={() => key} variant="outline" copiedLabel={words("key-copied")}>
          {words("key-copy")}
        </CopyButton>
        <Button type="button" onClick={onClose}>
          {t(dialog.confirm.label)}
        </Button>
      </ModalFooter>
    </Modal>
  );
}
