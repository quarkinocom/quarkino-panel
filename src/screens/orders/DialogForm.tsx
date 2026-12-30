"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { Modal, ModalBody } from "@/components/ui/modal";
import type { AppError } from "@/lib/api/app-error";
import type { FormValues } from "@/lib/forms/types";
import type { FieldBindings } from "@/lib/pages/binding";
import { DialogHeading, Note } from "@/lib/pages/PageDialogs";
import { PageForm } from "@/lib/pages/lazy-page-form";
import { usePage } from "@/lib/pages/PageProvider";
import type { PageField } from "@/lib/pages/schema";

/** One of the config's dialogs, drawn by a component that has more to say than a form. */
export function DialogForm({
  id,
  values,
  fields,
  bindings,
  initial,
  about,
  says,
  onSubmit,
  onClose,
  formKey,
  children,
  instead,
}: {
  /** The dialog's id in the config. */
  id: string;
  /** For the `{…}` in its words. */
  values?: Record<string, string>;
  /** Instead of the config's own, where the design's do not fit the contract. */
  fields?: readonly PageField[];
  bindings: FieldBindings;
  initial?: FormValues;
  about?: unknown;
  /** What it says of what it holds now, above its fields. */
  says?: React.ComponentProps<typeof PageForm>["says"];
  onSubmit: (values: FormValues) => Promise<void>;
  onClose: () => void;
  /** Another one starts the form over, inside the same dialog. */
  formKey?: string;
  /** Above the form. */
  children?: React.ReactNode;
  /** Instead of the form: what it needs is still being read, or cannot be. */
  instead?: React.ReactNode;
}) {
  const { config, t } = usePage();
  const tPages = useTranslations("pages");
  const dialog = config.dialogs[id]!;
  const cancel = (
    <Button type="button" variant="outline" onClick={onClose}>
      {tPages("cancel")}
    </Button>
  );
  return (
    <Modal isOpen onClose={onClose} layout="sections">
      <DialogHeading dialog={dialog} values={values} />
      <ModalBody scroll className="flex flex-col gap-5">
        {instead ? (
          <>
            {instead}
            <div>{cancel}</div>
          </>
        ) : (
          <>
            {dialog.callout && (
              <Note tone={dialog.callout.tone}>{t(dialog.callout.body, values)}</Note>
            )}
            {children}
            <PageForm
              key={formKey}
              groups={[{ id: "dialog", fields: fields ?? dialog.fields ?? [] }]}
              bindings={bindings}
              initial={initial}
              about={about}
              says={says}
              submitLabel={t(dialog.confirm.label)}
              successMessage={t(dialog.toast ?? dialog.confirm.label, values)}
              cancel={cancel}
              onSubmit={onSubmit}
            />
          </>
        )}
      </ModalBody>
    </Modal>
  );
}

/**
 * What a form waits for once a confirmation has taken its place: nothing. The
 * form is gone from the page, and must not say that anything was saved.
 */
export const takenOver = () => new Promise<never>(() => {});

/** A form that is not ready, said where a refusal of the server's would be. */
export const unsent = (message: string): AppError => ({
  code: "VALIDATION_FAILED",
  message,
  status: 422,
});
