"use client";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { Modal, ModalBody, ModalFooter } from "@/components/ui/modal";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { DialogHeading, Note } from "@/lib/pages/PageDialogs";
import { usePage } from "@/lib/pages/PageProvider";

const STEPS = ["open", "look", "record", "back"] as const;

/** How an unanswered refund is decided, step by step. */
export function HowToDialog({ onClose }: CustomDialogProps) {
  const { config, reading } = usePage();
  const { words } = reading;
  const tPages = useTranslations("pages");
  return (
    <Modal isOpen onClose={onClose} layout="sections">
      <DialogHeading dialog={config.dialogs.howto!} />
      <ModalBody scroll className="flex flex-col gap-5">
        <ol className="text-theme-sm text-foreground leading-prose flex list-decimal flex-col gap-2 ps-5">
          {STEPS.map((step) => (
            <li key={step}>{words(`howto.${step}`)}</li>
          ))}
        </ol>
        <Note tone="warning">{words("howto.until")}</Note>
        <Note tone="info">{words("howto.once")}</Note>
      </ModalBody>
      <ModalFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          {tPages("close")}
        </Button>
      </ModalFooter>
    </Modal>
  );
}
