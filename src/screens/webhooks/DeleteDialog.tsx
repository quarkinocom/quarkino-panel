"use client";
import { useTranslations } from "next-intl";

import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { useToast } from "@/components/ui/toast";
import { deleteWebhookSubscription } from "@/lib/api/generated/quarkino-operations";
import type { Answer } from "@/lib/api/shapes";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { usePage } from "@/lib/pages/PageProvider";

type Subscription = Answer<"getWebhookSubscription">["webhookSubscription"];

/** The log goes with it, and nothing brings it back, so it asks for the word. */
export function DeleteDialog({ record, onClose }: CustomDialogProps) {
  const subscription = record as Pick<Subscription, "id" | "url">;
  const { perform, reading, t, tools } = usePage();
  const tPages = useTranslations("pages");
  const toast = useToast();
  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      tone="danger"
      title={t("dialogs.delete.title", { name: subscription.url })}
      description={t("dialogs.delete.body")}
      confirmLabel={t("dialogs.delete.confirm.label")}
      cancelLabel={tPages("cancel")}
      typed={reading.words("typed-word")}
      onConfirm={async () => {
        await perform(deleteWebhookSubscription, { params: { id: subscription.id } });
        toast({ title: t("dialogs.delete.toast"), variant: "success" });
        tools.go("list");
      }}
    />
  );
}
