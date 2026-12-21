"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { FactList } from "@/components/ui/fact-list";
import { Modal, ModalBody, ModalFooter } from "@/components/ui/modal";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { Cell, Chips } from "@/lib/pages/cells";
import { DialogHeading, Note } from "@/lib/pages/PageDialogs";
import { usePage } from "@/lib/pages/PageProvider";

import { statusOf, type Delivery } from "./webhooks";

/** What the server says of one delivery. The payload and the receiver's body are not in it. */
export function DeliveryDialog({ record, onClose }: CustomDialogProps) {
  const { config, reading, t } = usePage();
  const tPages = useTranslations("pages");
  const { words } = reading;
  const delivery = record as Delivery;
  const dialog = config.dialogs.delivery!;
  const missingReason = tPages("not-set");
  return (
    <Modal isOpen onClose={onClose} layout="sections">
      <DialogHeading dialog={dialog} values={{ name: delivery.eventKey }} />
      <ModalBody scroll className="flex flex-col gap-5">
        <FactList
          items={[
            {
              id: "event",
              label: words("event"),
              value: <Cell kind="code" value={delivery.eventKey} />,
              missingReason,
            },
            {
              id: "id",
              label: words("event-id"),
              value: <Cell kind="code" value={delivery.eventId} />,
              missingReason,
            },
            {
              id: "status",
              label: words("status"),
              value: <Chips chips={[statusOf(delivery, reading)]} />,
              missingReason,
            },
            {
              id: "attempts",
              label: words("attempts"),
              value: <Cell kind="num" value={delivery.attempts} />,
              missingReason,
            },
            {
              id: "resends",
              label: words("resends"),
              value: <Cell kind="num" value={delivery.resends} />,
              missingReason,
            },
            {
              id: "occurred",
              label: words("occurred"),
              value: <Cell kind="date" value={delivery.occurredAt} />,
              missingReason,
            },
            {
              id: "last",
              label: words("last-attempt"),
              value: <Cell kind="date" value={delivery.lastAttemptAt} />,
              missingReason,
            },
            {
              id: "code",
              label: words("last-answer"),
              value: <Cell kind="code" value={delivery.lastStatusCode?.toString()} />,
              missingReason,
            },
            {
              id: "error",
              label: words("last-error"),
              value: delivery.lastError,
              missingReason,
            },
            {
              id: "next",
              label: words("next-attempt"),
              value: <Cell kind="date" value={delivery.nextAttemptAt} />,
              missingReason,
            },
            {
              id: "delivered",
              label: words("delivered-at"),
              value: <Cell kind="date" value={delivery.deliveredAt} />,
              missingReason,
            },
          ]}
        />
        <Note tone="info">{words("payload-note")}</Note>
      </ModalBody>
      <ModalFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          {t(dialog.confirm.label)}
        </Button>
      </ModalFooter>
    </Modal>
  );
}
