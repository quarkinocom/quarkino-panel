"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { useToast } from "@/components/ui/toast";
import { sendBroadcast } from "@/lib/api/generated/quarkino-operations";
import type { Answer } from "@/lib/api/shapes";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { usePage } from "@/lib/pages/PageProvider";

import { audienceText, classChip, kindName, startText, type Listed } from "./broadcasts";

/**
 * Sends to real people. It says what the contract says: where and when it goes,
 * that it cannot be edited after, and that what has gone cannot be called back.
 * Nobody is counted before it goes, because the contract counts the audience
 * only in its answer. The word to type is one the operator has to read.
 */
export function SendDialog({ record, onClose }: CustomDialogProps) {
  const broadcast = record as Listed;
  const { perform, reading, t, tools } = usePage();
  const tPages = useTranslations("pages");
  const toast = useToast();
  const { words } = reading;
  const word = words("typed-send");
  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      tone="danger"
      title={t("dialogs.send.title", { name: broadcast.title })}
      description={
        <>
          <span className="text-foreground block font-medium">
            {words("send-summary", {
              channel: kindName(broadcast.channelKind, words),
              audience: audienceText(broadcast, reading),
              class: classChip(broadcast, reading).label,
              when: startText(broadcast, reading),
            })}
          </span>
          <span className="mt-3 block">{t("dialogs.send.body")}</span>
          <span className="mt-3 block">{t("dialogs.send.callout.body")}</span>
          <span className="text-foreground mt-3 block">{words("typed-note", { word })}</span>
        </>
      }
      confirmLabel={t("dialogs.send.confirm.label")}
      cancelLabel={tPages("cancel")}
      typed={word}
      onConfirm={async () => {
        const sent = (await perform(sendBroadcast, {
          params: { id: broadcast.id },
        })) as Answer<"sendBroadcast">;
        toast({
          title: words("queued-count", { count: sent.audienceCount }),
          variant: "success",
        });
        tools.refresh();
      }}
    />
  );
}
