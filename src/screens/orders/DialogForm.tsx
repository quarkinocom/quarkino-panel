"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { Modal, ModalBody } from "@/components/ui/modal";
import type { FormValues } from "@/lib/forms/types";
import type { FieldBindings } from "@/lib/pages/binding";
import { DialogHeading, Note } from "@/lib/pages/PageDialogs";
import { PageForm } from "@/lib/pages/PageForm";
import { usePage } from "@/lib/pages/PageProvider";

/** One of the config's dialogs, drawn by a component that has more to say than a form. */
export function DialogForm({
  id,
  values,
  bindings,
  initial,
  about,
  onSubmit,
  onClose,
  children,
  instead,
}: {
  /** The dialog's id in the config. */
  id: string;
  /** For the `{…}` in its words. */
  values?: Record<string, string>;
  bindings: FieldBindings;
  initial?: FormValues;
  about?: unknown;
  onSubmit: (values: FormValues) => Promise<void>;
  onClose: () => void;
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
              groups={[{ id: "dialog", fields: dialog.fields ?? [] }]}
              bindings={bindings}
              initial={initial}
              about={about}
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
