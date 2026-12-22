"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { Modal, ModalBody } from "@/components/ui/modal";
import { TRANSPORT_ERROR, type AppError } from "@/lib/api/app-error";
import {
  beginMyPasskeyRegistration,
  finishMyPasskeyRegistration,
} from "@/lib/api/generated/quarkino-operations";
import { createsPasskeys, makePasskey } from "@/lib/api/react/passkey";
import type { Answer, Body } from "@/lib/api/shapes";
import type { CustomDialogProps, FieldBindings } from "@/lib/pages/binding";
import { DialogHeading, Note } from "@/lib/pages/PageDialogs";
import { PageForm } from "@/lib/pages/lazy-page-form";
import { usePage } from "@/lib/pages/PageProvider";

const FIELDS: FieldBindings = { label: { name: "label", rules: { maxLength: 100 } } };

/** The name, then the browser's own prompt, then the server's yes. */
export function AddPasskeyDialog({ onClose }: CustomDialogProps) {
  const { config, perform, reading, t, tools } = usePage();
  const { words } = reading;
  const tPages = useTranslations("pages");
  const dialog = config.dialogs.passkeyAdd!;

  const cancel = (
    <Button type="button" variant="outline" onClick={onClose}>
      {tPages("cancel")}
    </Button>
  );

  const register = async (label: string) => {
    const { options, token } = (await perform(
      beginMyPasskeyRegistration,
    )) as Answer<"beginMyPasskeyRegistration">;
    const response = await makePasskey(options);
    if (!response) {
      throw {
        code: TRANSPORT_ERROR.UNKNOWN,
        message: words("passkey-failed"),
        status: 0,
      } satisfies AppError;
    }
    const made = (await perform(finishMyPasskeyRegistration, {
      body: { token, response, ...(label ? { label } : {}) } as Body<"finishMyPasskeyRegistration">,
    })) as Answer<"finishMyPasskeyRegistration">;
    onClose();
    // Only the account's first second step comes with codes.
    if (made.recoveryCodes?.length) tools.open("codes", made.recoveryCodes);
  };

  return (
    <Modal isOpen onClose={onClose} layout="sections">
      <DialogHeading dialog={dialog} />
      <ModalBody scroll className="flex flex-col gap-5">
        {createsPasskeys() ? (
          <>
            {dialog.callout && <Note tone={dialog.callout.tone}>{t(dialog.callout.body)}</Note>}
            <PageForm
              groups={[{ id: "passkey", fields: dialog.fields ?? [] }]}
              bindings={FIELDS}
              submitLabel={t(dialog.confirm.label)}
              successMessage={t(dialog.toast!)}
              cancel={cancel}
              onSubmit={({ label }) => register(String(label ?? "").trim())}
            />
          </>
        ) : (
          <>
            <Note tone="warning">{words("no-passkeys-here")}</Note>
            <div>{cancel}</div>
          </>
        )}
      </ModalBody>
    </Modal>
  );
}
