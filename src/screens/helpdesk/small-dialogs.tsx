"use client";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { Modal, ModalBody, ModalFooter } from "@/components/ui/modal";
import { Sheet, SheetBody, SheetContent } from "@/components/ui/sheet";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { DialogHeading, Note } from "@/lib/pages/PageDialogs";
import { usePage } from "@/lib/pages/PageProvider";

import type { Opened } from "./desk";
import { RequesterFacts } from "./RequesterPanel";

/** On a phone: who is asking, over the thread. */
export function RequesterSheet({ record, onClose }: CustomDialogProps) {
  const { t } = usePage();
  const tCommon = useTranslations("common.actions");
  return (
    <Sheet
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <SheetContent
        side="bottom"
        title={t("dialogs.requester.title")}
        closeLabel={tCommon("close")}
      >
        <SheetBody scroll>
          <RequesterFacts opened={record as Opened} />
        </SheetBody>
      </SheetContent>
    </Sheet>
  );
}

/** Picking up was refused: this operator serves as many chats as they may. */
export function OverCapacityDialog({ record, onClose }: CustomDialogProps) {
  const { config, t } = usePage();
  const dialog = config.dialogs.overCapacity!;
  return (
    <Modal isOpen onClose={onClose} layout="sections">
      <DialogHeading dialog={dialog} />
      <ModalBody>
        <Note tone="warning">{(record as { reason: string }).reason}</Note>
      </ModalBody>
      <ModalFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          {t(dialog.confirm.label)}
        </Button>
      </ModalFooter>
    </Modal>
  );
}
