"use client";
import { useTranslations } from "next-intl";
import Link from "next/link";
import * as React from "react";

import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Modal, ModalBody, ModalFooter } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { isAppError } from "@/lib/api/app-error";
import { deleteCustomerGroup, listUsers } from "@/lib/api/generated/quarkino-operations";
import type { Row } from "@/lib/api/shapes";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { DialogHeading, Note } from "@/lib/pages/PageDialogs";
import { usePage } from "@/lib/pages/PageProvider";

/** Customers, price lists or membership plans still name it. */
const IN_USE = "customer_group.in_use";

/**
 * Deletes a group. What still uses one is counted by the server when it is asked,
 * and that answer takes the question's place, with the way to the members.
 */
export function DeleteGroupDialog({ record, onClose }: CustomDialogProps) {
  const { id, name } = record as Row<"listCustomerGroups", "groups">;
  const { config, offered, params, perform, reading, t, tools, viewHref } = usePage();
  const tPages = useTranslations("pages");
  const toast = useToast();
  const [inUse, setInUse] = React.useState<string | null>(null);

  if (inUse !== null) {
    return (
      <Modal isOpen onClose={onClose} layout="sections">
        <DialogHeading dialog={config.dialogs.inUse!} values={{ name }} />
        <ModalBody className="flex flex-col gap-4">
          <p className="text-theme-sm text-foreground">{inUse}</p>
          <Note tone="warning">{t("dialogs.inUse.callout.body")}</Note>
        </ModalBody>
        <ModalFooter>
          {offered(listUsers) && (
            <Button asChild variant="outline">
              <Link href={`${viewHref("group", { id })}?tab=members`} onClick={onClose}>
                {reading.words("see-members")}
              </Link>
            </Button>
          )}
          <Button type="button" onClick={onClose}>
            {t("dialogs.inUse.confirm.label")}
          </Button>
        </ModalFooter>
      </Modal>
    );
  }
  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      tone="danger"
      title={t("dialogs.deleteGroup.title", { name })}
      description={t("dialogs.deleteGroup.body")}
      confirmLabel={t("dialogs.deleteGroup.confirm.label")}
      cancelLabel={tPages("cancel")}
      onConfirm={async () => {
        try {
          await perform(deleteCustomerGroup, { params: { id } });
        } catch (error) {
          if (!isAppError(error) || error.key !== IN_USE) throw error;
          setInUse(error.message);
          // The question gives way to the answer, and is not closed.
          return new Promise<never>(() => {});
        }
        toast({ title: t("dialogs.deleteGroup.toast"), variant: "success" });
        // On its own page there is nothing left to read.
        if (params.id === id) tools.go("list");
      }}
    />
  );
}
