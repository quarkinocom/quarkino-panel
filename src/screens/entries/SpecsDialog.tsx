"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Modal, ModalBody } from "@/components/ui/modal";
import { SchemaForm } from "@/components/ui/schema-form";
import { SkeletonText } from "@/components/ui/skeleton";
import { isAppError } from "@/lib/api/app-error";
import { setEntrySpecs } from "@/lib/api/generated/quarkino-operations";
import type { FormValues } from "@/lib/forms/types";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { ReadFailure } from "@/lib/pages/blocks";
import { registerPageFields } from "@/lib/pages/fields";
import { DialogHeading, Note } from "@/lib/pages/PageDialogs";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import { specs, type Specs } from "./entries";
import { sheetBody, sheetErrors, sheetFields, sheetValues } from "./specs";

registerPageFields();

function Sheet({ sheet, onClose }: { sheet: Specs; onClose: () => void }) {
  const { config, perform, reading, t } = usePage();
  const tPages = useTranslations("pages");
  const dialog = config.dialogs.specs!;
  const [held] = React.useState(() => sheetValues(sheet));
  const [typed, setTyped] = React.useState<FormValues>(held);

  return (
    <SchemaForm
      fields={sheetFields(sheet, typed, reading)}
      defaultValues={held}
      submitLabel={t(dialog.confirm.label)}
      successMessage={t(dialog.toast!)}
      cancel={
        <Button type="button" variant="outline" onClick={onClose}>
          {tPages("cancel")}
        </Button>
      }
      onChange={(next) => queueMicrotask(() => setTyped(next))}
      onSubmit={async (values) => {
        try {
          await perform(setEntrySpecs, { body: sheetBody(values, sheet) });
        } catch (error) {
          throw isAppError(error) && error.fields
            ? { ...error, fields: sheetErrors(error.fields, sheet) }
            : error;
        }
        onClose();
      }}
    />
  );
}

export function SpecsDialog({ onClose }: CustomDialogProps) {
  const { config, reading, t } = usePage();
  const { record, error, refetch } = useRecord(specs);
  const dialog = config.dialogs.specs!;
  return (
    <Modal isOpen onClose={onClose} layout="sections">
      <DialogHeading dialog={dialog} />
      <ModalBody scroll className="flex flex-col gap-5">
        {record?.form && dialog.callout && (
          <Note tone={dialog.callout.tone}>{t(dialog.callout.body)}</Note>
        )}
        {record ? (
          record.form ? (
            <Sheet sheet={record} onClose={onClose} />
          ) : (
            <EmptyState title={reading.words("no-spec-form")} action={null} />
          )
        ) : error ? (
          <ReadFailure error={error} onRetry={() => void refetch()} />
        ) : (
          <SkeletonText lines={6} />
        )}
      </ModalBody>
    </Modal>
  );
}
