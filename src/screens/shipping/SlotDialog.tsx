"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { FactList } from "@/components/ui/fact-list";
import { Modal, ModalBody, ModalFooter } from "@/components/ui/modal";
import { updateShippingSlot } from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body } from "@/lib/api/shapes";
import { formatDay } from "@/lib/format";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { DialogHeading, Note } from "@/lib/pages/PageDialogs";
import { PageForm } from "@/lib/pages/lazy-page-form";
import { usePage } from "@/lib/pages/PageProvider";

import { Bookings } from "./Bookings";
import { number, slotFields, slotName, text, weekdaysOf, type Over, type Slot } from "./shipping";

/**
 * One slot. Fewer seats may leave days with more bookings than they hold; the
 * answer to the save names them, and the dialog stays open to say so.
 */
export function SlotDialog({ record, onClose }: CustomDialogProps) {
  const slot = record as Slot;
  const { config, perform, reading, t } = usePage();
  const { locale, words } = reading;
  const tPages = useTranslations("pages");
  const [over, setOver] = React.useState<Over>([]);
  const dialog = config.dialogs.slot!;
  const heading = <DialogHeading dialog={dialog} values={{ name: slotName(slot) }} />;

  if (over.length > 0) {
    return (
      <Modal isOpen onClose={onClose} layout="sections">
        {heading}
        <ModalBody scroll className="flex flex-col gap-5">
          <p role="alert" className="text-foreground font-medium">
            {words("over-title")}
          </p>
          <FactList
            items={over.map(({ booked, capacity, date }) => ({
              id: date,
              label: formatDay(date, { locale, weekday: "short" }),
              value: words("over-day", { booked, capacity }),
              missingReason: tPages("not-set"),
            }))}
          />
          <Note tone="warning">{words("over-body")}</Note>
          <Bookings
            seat={{
              day: over[0]!.date,
              methodId: slot.methodId,
              slotId: slot.id,
              slot: slotName(slot),
            }}
          />
        </ModalBody>
        <ModalFooter>
          <Button type="button" onClick={onClose}>
            {words("close")}
          </Button>
        </ModalFooter>
      </Modal>
    );
  }
  return (
    <Modal isOpen onClose={onClose} layout="sections">
      {heading}
      <ModalBody scroll className="flex flex-col gap-5">
        <Note tone="warning">{t("dialogs.slot.callout.body")}</Note>
        <PageForm
          groups={[{ id: "dialog", fields: dialog.fields ?? [] }]}
          bindings={slotFields}
          initial={{
            label: slot.label ?? "",
            capacity: slot.capacity,
            startTime: slot.startTime,
            endTime: slot.endTime,
            weekdays: slot.weekdays?.map(String) ?? [],
            enabled: slot.enabled,
          }}
          submitLabel={t(dialog.confirm.label)}
          successMessage={t(dialog.toast!)}
          cancel={
            <Button type="button" variant="outline" onClick={onClose}>
              {tPages("cancel")}
            </Button>
          }
          onSubmit={async (values) => {
            const body: Body<"updateShippingSlot"> = {
              label: text(values.label) || null,
              capacity: number(values.capacity) ?? slot.capacity,
              startTime: text(values.startTime) || slot.startTime,
              endTime: text(values.endTime) || slot.endTime,
              // All of them, so that a day taken away is taken away: none is every day.
              weekdays: weekdaysOf(values.weekdays),
              enabled: values.enabled === true,
            };
            const answer = (await perform(updateShippingSlot, {
              params: { slotId: slot.id },
              body,
            })) as Answer<"updateShippingSlot">;
            if (answer.overSubscribed?.length) setOver(answer.overSubscribed);
            else onClose();
          }}
        />
      </ModalBody>
    </Modal>
  );
}
