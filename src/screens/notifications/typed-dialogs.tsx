"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { useToast } from "@/components/ui/toast";
import {
  deleteNotificationChannel,
  resetNotificationTemplate,
} from "@/lib/api/generated/quarkino-operations";
import type { Operation } from "@/lib/api/operations";
import type { Body } from "@/lib/api/shapes";
import type { CustomDialogProps, RequestParts } from "@/lib/pages/binding";
import { usePage } from "@/lib/pages/PageProvider";

import type { Channel, OpenText } from "./notifications";

/** A confirmation of what cannot be undone: a word of the record is typed first. */
function TypedDialog({
  dialog,
  name,
  typed,
  operation,
  parts,
  after,
  onClose,
}: {
  dialog: "deleteChannel" | "reset";
  name: string;
  typed: string;
  operation: Operation;
  parts: RequestParts;
  after?: () => void;
  onClose: () => void;
}) {
  const { perform, t } = usePage();
  const tPages = useTranslations("pages");
  const toast = useToast();
  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      tone="danger"
      title={t(`dialogs.${dialog}.title`, { name })}
      description={t(`dialogs.${dialog}.body`, { name })}
      confirmLabel={t(`dialogs.${dialog}.confirm.label`)}
      cancelLabel={tPages("cancel")}
      typed={typed}
      onConfirm={async () => {
        await perform(operation, parts);
        toast({ title: t(`dialogs.${dialog}.toast`), variant: "success" });
        after?.();
      }}
    />
  );
}

export function DeleteChannelDialog({ record, onClose }: CustomDialogProps) {
  const { id, name } = record as Channel;
  const { params, tools } = usePage();
  return (
    <TypedDialog
      dialog="deleteChannel"
      name={name}
      typed={name}
      operation={deleteNotificationChannel}
      parts={{ params: { id } }}
      // From its own page there is no page left.
      after={() => {
        if (params.id) tools.go("channels");
      }}
      onClose={onClose}
    />
  );
}

/** The text somebody wrote is kept nowhere once the first one is back. */
export function ResetDialog({ record, onClose }: CustomDialogProps) {
  const { eventKey, audience, locale, name } = record as OpenText;
  return (
    <TypedDialog
      dialog="reset"
      name={name}
      typed={eventKey}
      operation={resetNotificationTemplate}
      parts={{ body: { audience, locale } satisfies Body<"resetNotificationTemplate"> }}
      onClose={onClose}
    />
  );
}
