"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { Modal, ModalBody } from "@/components/ui/modal";
import type { FormValues } from "@/lib/forms/types";
import type { FieldBindings, RequestParts } from "@/lib/pages/binding";
import { DialogHeading, Note } from "@/lib/pages/PageDialogs";
import { PageForm } from "@/lib/pages/lazy-page-form";
import { usePage } from "@/lib/pages/PageProvider";

/** A dialog of the page, whose choices only another read of the same page knows. */
export function DialogForm({
  id,
  bindings,
  initial,
  about,
  request,
  ready = true,
  formKey,
  says,
  after,
  onClose,
  children,
}: {
  /** Its id in the config. */
  id: string;
  bindings: FieldBindings;
  initial?: FormValues;
  about?: unknown;
  request: (values: FormValues) => RequestParts;
  /** Whether there is enough to draw the form with. */
  ready?: boolean;
  /** The form starts again when this changes. */
  formKey?: React.Key | null;
  /** What it says of what it holds now. */
  says?: (values: FormValues) => React.ReactNode;
  /** Once it has worked and the dialog has gone. */
  after?: (answer: unknown) => void;
  onClose: () => void;
  /** Above the form: what it waits for, or what is chosen first. */
  children?: React.ReactNode;
}) {
  const { config, perform, t } = usePage();
  const tPages = useTranslations("pages");
  const dialog = config.dialogs[id]!;
  // One the binding leaves out is not asked for here.
  const fields = (dialog.fields ?? []).filter((field) => bindings[field.id]);
  return (
    <Modal isOpen onClose={onClose} layout="sections">
      <DialogHeading dialog={dialog} />
      <ModalBody scroll className="flex flex-col gap-5">
        {dialog.callout && <Note tone={dialog.callout.tone}>{t(dialog.callout.body)}</Note>}
        {children}
        {ready && (
          <PageForm
            key={formKey}
            groups={[{ id: "dialog", fields }]}
            bindings={bindings}
            initial={initial}
            about={about}
            says={says}
            submitLabel={t(dialog.confirm.label)}
            successMessage={t(dialog.toast ?? dialog.confirm.label)}
            cancel={
              <Button type="button" variant="outline" onClick={onClose}>
                {tPages("cancel")}
              </Button>
            }
            onSubmit={async (values) => {
              const answer = await perform(dialog.confirm.operation!, request(values));
              onClose();
              after?.(answer);
            }}
          />
        )}
      </ModalBody>
    </Modal>
  );
}
