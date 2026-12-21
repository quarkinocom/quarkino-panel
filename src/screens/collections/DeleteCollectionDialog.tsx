"use client";
import { useTranslations } from "next-intl";

import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { useToast } from "@/components/ui/toast";
import { deleteCollection } from "@/lib/api/generated/quarkino-operations";
import type { Row } from "@/lib/api/shapes";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { usePage } from "@/lib/pages/PageProvider";

/** There is no trash, so it asks for the collection's own key. */
export function DeleteCollectionDialog({ record, onClose }: CustomDialogProps) {
  const collection = record as Row<"listCollections", "collections">;
  const { params, perform, t, tools } = usePage();
  const tPages = useTranslations("pages");
  const toast = useToast();
  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      tone="danger"
      title={t("dialogs.delete.title", { name: collection.title })}
      description={t("dialogs.delete.body", { count: collection.itemCount })}
      confirmLabel={t("dialogs.delete.confirm.label")}
      cancelLabel={tPages("cancel")}
      typed={collection.key}
      onConfirm={async () => {
        await perform(deleteCollection, { params: { id: collection.id } });
        toast({ title: t("dialogs.delete.toast"), variant: "success" });
        // On its own page there is nothing left to read.
        if (params.id === collection.id) tools.go("list");
      }}
    />
  );
}
