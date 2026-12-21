"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { Modal, ModalBody } from "@/components/ui/modal";
import { SchemaForm } from "@/components/ui/schema-form";
import { SkeletonText } from "@/components/ui/skeleton";
import { setShippingMethodWindow } from "@/lib/api/generated/quarkino-operations";
import type { Body } from "@/lib/api/shapes";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { ReadFailure } from "@/lib/pages/blocks";
import { DialogHeading, Note } from "@/lib/pages/PageDialogs";
import { fieldMetadata, registerPageFields } from "@/lib/pages/fields";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import { HOLIDAYS } from "./holidays-field";
import { itsWindow, list, number, text, windowFields, type Method, type Window } from "./shipping";

registerPageFields();

/**
 * The calendar of a method. A save replaces all of it, so the form opens on what
 * the server has now and sends every field back.
 */
export function WindowDialog({ record, onClose }: CustomDialogProps) {
  const { id } = record as Method;
  const { config, perform, reading, t } = usePage();
  const tPages = useTranslations("pages");
  const { record: now, error, refetch } = useRecord<Window | null>(itsWindow);
  const dialog = config.dialogs.window!;
  const fields = (dialog.fields ?? []).map((field) => {
    const drawn = fieldMetadata(field, windowFields[field.id]!, {
      t,
      reading,
      editing: false,
      describe: (label, description) => tPages("option", { label, description }),
    });
    return field.id === "hol" ? { ...drawn, type: HOLIDAYS } : drawn;
  });
  return (
    <Modal isOpen onClose={onClose} layout="sections">
      <DialogHeading dialog={dialog} />
      <ModalBody scroll className="flex flex-col gap-5">
        <Note tone="warning">{t("dialogs.window.callout.body")}</Note>
        {now === undefined ? (
          error ? (
            <ReadFailure error={error} onRetry={() => void refetch()} />
          ) : (
            <SkeletonText lines={6} />
          )
        ) : (
          <SchemaForm
            fields={fields}
            defaultValues={{
              leadDays: now?.leadDays ?? null,
              maxAdvanceDays: now?.maxAdvanceDays ?? null,
              closedWeekdays: now?.closedWeekdays?.map(String) ?? [],
              holidays: now?.holidays ?? [],
              cutoffTime: now?.cutoffTime ?? "",
              timezone: now?.timezone ?? "",
            }}
            submitLabel={t(dialog.confirm.label)}
            successMessage={t(dialog.toast!)}
            cancel={
              <Button type="button" variant="outline" onClick={onClose}>
                {tPages("cancel")}
              </Button>
            }
            onSubmit={async (values) => {
              const [lead, ahead] = [number(values.leadDays), number(values.maxAdvanceDays)];
              const body: Body<"setShippingMethodWindow"> = {
                ...(lead === null ? {} : { leadDays: lead }),
                ...(ahead === null ? {} : { maxAdvanceDays: ahead }),
                closedWeekdays: list(values.closedWeekdays).map(Number),
                holidays: list(values.holidays),
                cutoffTime: text(values.cutoffTime) || null,
                ...(text(values.timezone) ? { timezone: text(values.timezone) } : {}),
              };
              await perform(setShippingMethodWindow, { params: { methodId: id }, body });
              onClose();
            }}
          />
        )}
      </ModalBody>
    </Modal>
  );
}
