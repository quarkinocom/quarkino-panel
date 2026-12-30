"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Modal, ModalBody, ModalHeader, ModalMedallion } from "@/components/ui/modal";
import { isAppError, type AppError } from "@/lib/api/app-error";

import { usePageActions } from "./actions";
import type { FormDialogBinding } from "./binding";
import { PageIcon, type PageIconName } from "./icons";
import { PageForm } from "./lazy-page-form";
import { usePage, type OpenDialog, type Subject } from "./PageProvider";
import type { BlockTone, PageDialog } from "./schema";

const ICON_TONE: Record<BlockTone, string> = {
  info: "text-info-strong",
  success: "text-success-strong",
  warning: "text-warning-strong",
  danger: "text-danger-strong",
};

/** A tinted sentence or two, for what a dialog has to say before it is answered. */
export function Note({
  tone,
  icon,
  children,
}: {
  tone: BlockTone;
  /** Drawn before the words, and hidden from a reader: the words say it. */
  icon?: PageIconName;
  children: React.ReactNode;
}) {
  const words = <p className="text-theme-sm text-foreground leading-prose">{children}</p>;
  return (
    <Card tone={tone}>
      <CardContent>
        {icon ? (
          <div className="flex items-start gap-3">
            <PageIcon name={icon} className={`mt-0.5 size-4 shrink-0 ${ICON_TONE[tone]}`} />
            {words}
          </div>
        ) : (
          words
        )}
      </CardContent>
    </Card>
  );
}

/** The heading every one of the page's dialogs has. */
export function DialogHeading({
  dialog,
  values,
}: {
  dialog: PageDialog;
  values?: Record<string, string | number>;
}) {
  const { t } = usePage();
  return (
    <ModalHeader
      medallion={
        dialog.icon && (
          <ModalMedallion tone={dialog.tone === "danger" ? "danger" : "primary"}>
            <PageIcon name={dialog.icon} className="size-6" />
          </ModalMedallion>
        )
      }
      title={t(dialog.title, values)}
      description={dialog.body ? t(dialog.body, values) : undefined}
    />
  );
}

function FormDialog({
  dialog,
  binding,
  subject,
  values,
  onClose,
}: {
  dialog: PageDialog;
  binding: FormDialogBinding<unknown>;
  subject: Subject;
  values: Record<string, string | number>;
  onClose: () => void;
}) {
  const { t, params, perform, reading, tools } = usePage();
  const tPages = useTranslations("pages");
  const [ended, setEnded] = React.useState<string | null>(null);
  const toast = dialog.toast ?? dialog.confirm.label;
  // A second Enter before the first answer is not a second request: what this
  // sends may move money or stock, and nothing on the server tells the two apart.
  const sending = React.useRef(false);
  const answered = React.useRef<Record<string, string | number>>({});

  if (ended !== null) {
    return (
      <Modal isOpen onClose={onClose} layout="sections">
        <DialogHeading dialog={{ ...dialog, body: undefined }} values={values} />
        <ModalBody className="flex flex-col gap-5">
          <Note tone="info">{ended}</Note>
          <div>
            <Button type="button" variant="outline" onClick={onClose}>
              {tPages("close")}
            </Button>
          </div>
        </ModalBody>
      </Modal>
    );
  }
  return (
    <Modal isOpen onClose={onClose} layout="sections">
      <DialogHeading dialog={dialog} values={values} />
      <ModalBody scroll className="flex flex-col gap-5">
        {dialog.callout && <Note tone={dialog.callout.tone}>{t(dialog.callout.body, values)}</Note>}
        <PageForm
          groups={[{ id: "dialog", fields: dialog.fields ?? [] }]}
          bindings={binding.fields}
          initial={binding.initial?.(subject.record)}
          about={subject.record}
          submitLabel={t(dialog.confirm.label)}
          successMessage={() => t(toast, { ...values, ...answered.current })}
          cancel={
            <Button type="button" variant="outline" onClick={onClose}>
              {tPages("cancel")}
            </Button>
          }
          says={
            binding.says &&
            ((held) => {
              const said = binding.says!(held, subject.record, reading);
              return said && <Note tone="info">{said}</Note>;
            })
          }
          onSubmit={async (sent) => {
            if (sending.current) return;
            sending.current = true;
            let answer: unknown;
            try {
              answer = await perform(
                dialog.confirm.operation!,
                binding.request(sent, params, subject.record),
              );
            } catch (error) {
              // Refused or unanswered: the operator may try again from the form.
              sending.current = false;
              if (isAppError(error) && error.key && binding.overtaken?.includes(error.key)) {
                setEnded(error.message);
                tools.refresh();
                // The form has gone, and must not say that anything was saved.
                return new Promise<never>(() => {});
              }
              const said = isAppError(error) && error.key && binding.refusals?.[error.key];
              if (said && isAppError(error)) {
                tools.open(said, { error, record: subject.record }, subject.name);
                return new Promise<never>(() => {});
              }
              const own = isAppError(error) && binding.saysInstead?.[error.key ?? ""];
              if (own) {
                const message = reading.words(own.words);
                throw { ...(error as AppError), message, fields: { [own.field]: message } };
              }
              const more = isAppError(error) && binding.saysAlso?.(error, reading);
              if (more) throw { ...(error as AppError), message: `${error.message} ${more}` };
              throw error;
            }
            answered.current = binding.answered?.(answer as never) ?? {};
            onClose();
            binding.after?.(answer as never, tools, sent);
          }}
        />
      </ModalBody>
    </Modal>
  );
}

function Confirmation({ open, onClose }: { open: OpenDialog; onClose: () => void }) {
  const { config, t } = usePage();
  const tPages = useTranslations("pages");
  const { call, confirm, dialogValues, typedFor } = usePageActions();
  const { subject } = open;
  const shared = {
    open: true,
    onOpenChange: (next: boolean) => {
      if (!next) onClose();
    },
    cancelLabel: tPages("cancel"),
  };

  if (open.dialog === undefined) {
    const label = t(open.action.label);
    return (
      <ConfirmDialog
        {...shared}
        tone={open.action.tone}
        title={tPages("confirm-title", { action: label })}
        description={tPages("confirm-body", { name: subject.name })}
        confirmLabel={label}
        onConfirm={() => call(open.action, subject)}
      />
    );
  }
  const dialog = config.dialogs[open.dialog]!;
  const id = open.dialog;
  const values = dialogValues(id, subject);
  return (
    <ConfirmDialog
      {...shared}
      tone={dialog.tone}
      typed={typedFor(id, subject)}
      icon={dialog.icon && <PageIcon name={dialog.icon} className="size-6" />}
      title={t(dialog.title, values)}
      description={
        <>
          {dialog.body && t(dialog.body, values)}
          {dialog.callout && (
            <span className="text-foreground mt-3 block">{t(dialog.callout.body, values)}</span>
          )}
        </>
      }
      confirmLabel={t(dialog.confirm.label)}
      onConfirm={() => confirm(id, subject)}
    />
  );
}

/** Whichever dialog the page has open. */
export function PageDialogs() {
  const { config, binding, opened, setOpened } = usePage();
  const { dialogValues } = usePageActions();
  if (!opened) return null;

  // Only this one: a dialog that opened another on its way out is not closed over it.
  const close = () => setOpened((current) => (current === opened ? null : current));
  const own = opened.dialog === undefined ? undefined : binding.dialogs?.[opened.dialog];

  if (own?.kind === "custom") {
    return <own.Component record={opened.subject.record} onClose={close} />;
  }
  if (own?.kind === "form") {
    return (
      <FormDialog
        key={opened.dialog}
        dialog={config.dialogs[opened.dialog!]!}
        binding={own}
        subject={opened.subject}
        values={dialogValues(opened.dialog!, opened.subject)}
        onClose={close}
      />
    );
  }
  return <Confirmation open={opened} onClose={close} />;
}
