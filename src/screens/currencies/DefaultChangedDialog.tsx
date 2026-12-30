"use client";
import { useTranslations } from "next-intl";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Modal, ModalBody, ModalFooter } from "@/components/ui/modal";
import type { CustomDialogProps, Refusal } from "@/lib/pages/binding";
import { DialogHeading } from "@/lib/pages/PageDialogs";
import { usePage } from "@/lib/pages/PageProvider";

/** Two people chose a default at once: what the server said, and the list as it is now. */
export function DefaultChangedDialog({ record, onClose }: CustomDialogProps) {
  const { error } = record as Refusal;
  const { config, t, tools } = usePage();
  const tPages = useTranslations("pages");
  const dialog = config.dialogs.defaultChanged!;
  return (
    <Modal isOpen onClose={onClose} layout="sections">
      <DialogHeading dialog={{ ...dialog, body: undefined }} />
      <ModalBody>
        <Alert variant="warning" title={error.message} />
      </ModalBody>
      <ModalFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          {tPages("close")}
        </Button>
        <Button
          type="button"
          onClick={() => {
            onClose();
            tools.refresh();
            tools.go("list");
          }}
        >
          {t(dialog.confirm.label)}
        </Button>
      </ModalFooter>
    </Modal>
  );
}
