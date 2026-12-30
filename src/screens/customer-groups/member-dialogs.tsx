"use client";
import { useTranslations } from "next-intl";

import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { useToast } from "@/components/ui/toast";
import { setCustomerGroupMembership } from "@/lib/api/generated/quarkino-operations";
import type { Body, Row } from "@/lib/api/shapes";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import { nameOf } from "../users/users";
import { thisGroup } from "./groups";

/** Takes one customer out of the group whose page this is. The request names it by its key. */
export function RemoveMemberDialog({ record, onClose }: CustomDialogProps) {
  const user = record as Row<"listUsers", "users">;
  const { perform, t } = usePage();
  const tPages = useTranslations("pages");
  const toast = useToast();
  const { record: group } = useRecord(thisGroup);
  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      tone="danger"
      title={t("dialogs.removeMember.title", {
        name: nameOf(user) || (user.email ?? ""),
        group: group?.name ?? "",
      })}
      description={t("dialogs.removeMember.body")}
      confirmLabel={t("dialogs.removeMember.confirm.label")}
      cancelLabel={tPages("cancel")}
      disabled={!group}
      onConfirm={async () => {
        await perform(setCustomerGroupMembership, {
          params: { userId: user.id },
          body: {
            groupKey: group!.key,
            member: false,
          } satisfies Body<"setCustomerGroupMembership">,
        });
        toast({ title: t("dialogs.removeMember.toast"), variant: "success" });
      }}
    />
  );
}
