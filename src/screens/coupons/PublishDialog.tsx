"use client";
import { useTranslations } from "next-intl";

import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { useToast } from "@/components/ui/toast";
import { publishCouponRulebook } from "@/lib/api/generated/quarkino-operations";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { PageIcon } from "@/lib/pages/icons";
import { Note } from "@/lib/pages/PageDialogs";
import { usePage } from "@/lib/pages/PageProvider";

import type { Rulebook } from "./promotions";

/** Copies the draft into a version that never changes. One with no rules takes nothing off, and that is said first. */
export function PublishDialog({ record, onClose }: CustomDialogProps) {
  const { id, draftRules, name } = record as Rulebook;
  const { perform, t } = usePage();
  const tPages = useTranslations("pages");
  const toast = useToast();
  const empty = draftRules.length === 0;
  const dialog = empty ? "publishEmpty" : "publish";
  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      icon={<PageIcon name="send" className="size-6" />}
      title={t(`dialogs.${dialog}.title`, { name })}
      description={t("dialogs.publish.body")}
      confirmLabel={t(`dialogs.${dialog}.confirm.label`)}
      cancelLabel={tPages("cancel")}
      onConfirm={async () => {
        await perform(publishCouponRulebook, { params: { id } });
        toast({ title: t("dialogs.publish.toast"), variant: "success" });
      }}
    >
      {empty && <Note tone="warning">{t("dialogs.publishEmpty.callout.body")}</Note>}
      <Note tone="danger">{t("dialogs.publish.callout.body")}</Note>
    </ConfirmDialog>
  );
}
