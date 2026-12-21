"use client";
import { Button } from "@/components/ui/button";
import { CodeBlock } from "@/components/ui/code-block";
import { Modal, ModalBody, ModalFooter } from "@/components/ui/modal";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { DialogHeading } from "@/lib/pages/PageDialogs";
import { usePage } from "@/lib/pages/PageProvider";

import type { EventKind } from "./webhooks";

/** The JSON Schema of an event's payload: what a receiver is promised. */
export function SchemaDialog({ record, onClose }: CustomDialogProps) {
  const { config, reading, t } = usePage();
  const { words } = reading;
  const event = record as EventKind;
  const dialog = config.dialogs.schema!;
  return (
    <Modal isOpen onClose={onClose} layout="sections">
      <DialogHeading dialog={dialog} values={{ name: event.key }} />
      <ModalBody scroll className="flex flex-col gap-5">
        <CodeBlock
          code={JSON.stringify(event.schema, null, 2)}
          caption={words("schema")}
          copy={{ label: words("copy"), copiedLabel: words("copied") }}
        />
      </ModalBody>
      <ModalFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          {t(dialog.confirm.label)}
        </Button>
      </ModalFooter>
    </Modal>
  );
}
