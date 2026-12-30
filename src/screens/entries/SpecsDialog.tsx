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

function Sheet({
  sheet,
  onClose,
  onConflict,
}: {
  sheet: Specs;
  onClose: () => void;
  /** Somebody saved the sheet after it was opened here. */
  onConflict: () => void;
}) {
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
          if (isAppError(error) && error.changedSinceRead) onConflict();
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
  const { record, error, isFetching, refetch } = useRecord(specs);
  const dialog = config.dialogs.specs!;
  const [conflict, setConflict] = React.useState(false);
  // Each reading is a form of its own, so a newer sheet is opened and not mixed in.
  const [round, setRound] = React.useState(0);
  const reload = async () => {
    await refetch();
    setRound((now) => now + 1);
    setConflict(false);
  };
  return (
    <Modal isOpen onClose={onClose} layout="sections">
      <DialogHeading dialog={dialog} />
      <ModalBody scroll className="flex flex-col gap-5">
        {record?.form && dialog.callout && (
          <Note tone={dialog.callout.tone}>{t(dialog.callout.body)}</Note>
        )}
        {record ? (
          record.form ? (
            <>
              {conflict && (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-theme-sm text-foreground font-medium">
                    {reading.words("specs-conflict")}
                  </p>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    loading={isFetching}
                    onClick={() => void reload()}
                  >
                    {reading.words("reload")}
                  </Button>
                </div>
              )}
              <Sheet
                key={round}
                sheet={record}
                onClose={onClose}
                onConflict={() => setConflict(true)}
              />
            </>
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
