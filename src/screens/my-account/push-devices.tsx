"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Modal, ModalBody, ModalFooter } from "@/components/ui/modal";
import { isAppError, TRANSPORT_ERROR, type AppError } from "@/lib/api/app-error";
import { registerMyPushDevice } from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body } from "@/lib/api/shapes";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { PageIcon } from "@/lib/pages/icons";
import { PageForm } from "@/lib/pages/lazy-page-form";
import { DialogHeading, Note } from "@/lib/pages/PageDialogs";
import { usePage, useRecord } from "@/lib/pages/PageProvider";
import { blocksOf } from "@/lib/pages/schema";
import { subscribeToPush, supportsPush } from "@/lib/push";

import { DEVICE } from "./phone-fields";
import { pushKey, rememberHere } from "./push";
import { deviceName } from "./user-agent";

/** The way to add this browser, where the instance and the browser both can. */
export function RegisterBrowser() {
  const { config, reading, t, tools } = usePage();
  const { words } = reading;
  const { record } = useRecord(pushKey);
  const block = blocksOf(config.views.account!).find((one) => one.id === "callout");
  return (
    <div className="flex flex-col items-start gap-3">
      {record &&
        (!record.key ? (
          <Note tone="info">{words("push.off")}</Note>
        ) : !supportsPush() ? (
          <Note tone="info">{words("push.unsupported")}</Note>
        ) : (
          <Button type="button" variant="outline" onClick={() => tools.open("pushAdd")}>
            <PageIcon name="plus" />
            {t(config.dialogs.pushAdd!.title)}
          </Button>
        ))}
      {block?.type === "callout" && block.body && (
        <p className="text-theme-sm text-foreground-muted">{t(block.body)}</p>
      )}
    </div>
  );
}

const TAKEN = "notification.push_subscription_not_yours";

/** A name, then the browser's own question, then the server's yes. */
export function AddPushDialog({ onClose }: CustomDialogProps) {
  const { config, perform, reading, t, tools } = usePage();
  const { words } = reading;
  const tPages = useTranslations("pages");
  const { record } = useRecord(pushKey);
  const dialog = config.dialogs.pushAdd!;

  const refused = (why: "denied" | "taken") => {
    onClose();
    tools.open("pushRefused", why);
    // The form must not say that it was registered.
    return {
      code: TRANSPORT_ERROR.UNKNOWN,
      message: words(`push.${why}`),
      status: 0,
    } satisfies AppError;
  };
  const register = async (label: string) => {
    const made = await subscribeToPush(record!.key!);
    if (!made) throw refused("denied");
    try {
      const { id } = (await perform(registerMyPushDevice, {
        body: { ...made, ...(label && { label }) } as Body<"registerMyPushDevice">,
      })) as Answer<"registerMyPushDevice">;
      rememberHere(id);
      tools.refresh();
      onClose();
    } catch (error) {
      if (isAppError(error) && error.key === TAKEN) throw refused("taken");
      throw error;
    }
  };

  return (
    <Modal isOpen onClose={onClose} layout="sections">
      <DialogHeading dialog={dialog} />
      <ModalBody scroll>
        {record?.key && (
          <PageForm
            groups={[{ id: "device", fields: dialog.fields ?? [] }]}
            bindings={DEVICE}
            initial={{ label: deviceName(navigator.userAgent, reading) }}
            submitLabel={t(dialog.confirm.label)}
            successMessage={t(dialog.toast!)}
            cancel={
              <Button type="button" variant="outline" onClick={onClose}>
                {tPages("cancel")}
              </Button>
            }
            onSubmit={({ label }) => register(String(label ?? "").trim())}
          />
        )}
      </ModalBody>
    </Modal>
  );
}

export function PushRefusedDialog({ record, onClose }: CustomDialogProps) {
  const { config, reading, tools } = usePage();
  const { words } = reading;
  const tPages = useTranslations("pages");
  const taken = record === "taken";
  const why = taken ? "taken" : "denied";
  return (
    <Modal isOpen onClose={onClose} layout="sections">
      <DialogHeading dialog={config.dialogs.pushRefused!} />
      <ModalBody>
        <Alert
          variant={taken ? "danger" : "warning"}
          title={words(`push.${why}`)}
          message={words(`push.${why}-body`)}
        />
      </ModalBody>
      <ModalFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          {tPages("close")}
        </Button>
        {!taken && (
          <Button
            type="button"
            onClick={() => {
              onClose();
              tools.open("pushAdd");
            }}
          >
            {words("push.again")}
          </Button>
        )}
      </ModalFooter>
    </Modal>
  );
}
