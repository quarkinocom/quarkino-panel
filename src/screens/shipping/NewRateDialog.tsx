"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { Modal, ModalBody } from "@/components/ui/modal";
import { createShippingRate } from "@/lib/api/generated/quarkino-operations";
import type { Body } from "@/lib/api/shapes";
import { majorToMinorUnits } from "@/lib/format";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { DialogHeading } from "@/lib/pages/PageDialogs";
import { PageForm } from "@/lib/pages/lazy-page-form";
import { usePage } from "@/lib/pages/PageProvider";

import { newRateFields, number, text, type Method } from "./shipping";

/**
 * A fee for one method in one zone. The contract would take it without a
 * currency, but nobody could then say what the amount typed is an amount of.
 */
export function NewRateDialog({ record, onClose }: CustomDialogProps) {
  // From a method's page it is about that method; from the list, about none yet.
  const method = record as Method | undefined;
  const { config, perform, t } = usePage();
  const tPages = useTranslations("pages");
  const dialog = config.dialogs.newRate!;
  return (
    <Modal isOpen onClose={onClose} layout="sections">
      <DialogHeading dialog={dialog} />
      <ModalBody scroll className="flex flex-col gap-5">
        <PageForm
          groups={[
            {
              id: "dialog",
              fields: (dialog.fields ?? []).map((field) => ({ ...field, required: true as const })),
            },
          ]}
          bindings={newRateFields}
          initial={method ? { methodId: method.id } : {}}
          submitLabel={t(dialog.confirm.label)}
          successMessage={t(dialog.toast!)}
          cancel={
            <Button type="button" variant="outline" onClick={onClose}>
              {tPages("cancel")}
            </Button>
          }
          onSubmit={async (values) => {
            const currencyCode = text(values.currencyCode);
            const body: Body<"createShippingRate"> = {
              methodId: text(values.methodId),
              zoneId: text(values.zoneId),
              amountMinor: majorToMinorUnits(number(values.amountMinor) ?? 0, currencyCode),
              currencyCode,
            };
            await perform(createShippingRate, { body });
            onClose();
          }}
        />
      </ModalBody>
    </Modal>
  );
}
