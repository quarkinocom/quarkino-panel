"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { Alert } from "@/components/ui/alert";
import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { Item, ItemActions, ItemContent, ItemDescription, ItemTitle } from "@/components/ui/item";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/components/ui/toast";
import { deleteMedia, listMediaUsages } from "@/lib/api/generated/quarkino-operations";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import { DELETE_WORD, usagesOf, type Asset, type Orphan } from "./media";

/**
 * Deletes a file for good. The server refuses one that is in use, also where
 * the use is inside a text and no list names it, so "anyway" is always there.
 */
export function DeleteDialog({ record, onClose }: CustomDialogProps) {
  const { config, offered, params, perform, reading, t, tools } = usePage();
  const { words } = reading;
  const tPages = useTranslations("pages");
  const toast = useToast();
  const { id, originalName } = record as Asset | Orphan;
  const [force, setForce] = React.useState(false);
  const usages = useRecord(offered(listMediaUsages) ? usagesOf(id) : undefined);
  const count = usages.record?.total ?? 0;
  const dialog = config.dialogs.delete!;
  const anyway = dialog.fields?.find((field) => field.id === "force");

  return (
    <ConfirmDialog
      open
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
      tone="danger"
      title={t(dialog.title, { name: originalName })}
      description={dialog.body ? t(dialog.body) : ""}
      confirmLabel={t(dialog.confirm.label)}
      cancelLabel={tPages("cancel")}
      typed={DELETE_WORD}
      onConfirm={async () => {
        await perform(deleteMedia, {
          params: { id },
          query: force ? { force: "true" } : undefined,
        });
        toast({ title: t(dialog.toast!), variant: "success" });
        if (params.id === id) tools.go("list");
      }}
    >
      {count > 0 && dialog.callout && (
        <Alert
          variant="danger"
          title={words("used-in", { count })}
          message={t(dialog.callout.body)}
        />
      )}
      {anyway && (
        <Item size="sm">
          <ItemContent>
            <ItemTitle>{t(anyway.label)}</ItemTitle>
            {anyway.help && <ItemDescription>{t(anyway.help)}</ItemDescription>}
          </ItemContent>
          <ItemActions>
            <Switch aria-label={t(anyway.label)} checked={force} onCheckedChange={setForce} />
          </ItemActions>
        </Item>
      )}
    </ConfirmDialog>
  );
}
