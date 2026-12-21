"use client";
import { useTranslations } from "next-intl";
import Link from "next/link";

import { Alert } from "@/components/ui/alert";
import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
} from "@/components/ui/item";
import { useToast } from "@/components/ui/toast";
import { deleteEntry, listIncomingEntryReferences } from "@/lib/api/generated/quarkino-operations";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { PageIcon } from "@/lib/pages/icons";
import { usePage, useRecord } from "@/lib/pages/PageProvider";
import { metaLine } from "@/lib/format";

import { pointingAt, statusChip, type EntryRow } from "./entries";

/**
 * To the trash. The server refuses it while another entry points here, with no
 * way past, so the ones that do are listed and there is nothing to confirm.
 */
export function DeleteEntryDialog({ record, onClose }: CustomDialogProps) {
  const { config, offered, params, perform, reading, t, tools, viewHref } = usePage();
  const { locale, words } = reading;
  const tPages = useTranslations("pages");
  const toast = useToast();
  const { id = "", title = "" } = record as EntryRow;
  const incoming = useRecord(offered(listIncomingEntryReferences) ? pointingAt(id) : undefined);
  const from = incoming.record ?? [];
  const dialog = config.dialogs.delete!;

  return (
    <ConfirmDialog
      open
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
      tone="danger"
      icon={dialog.icon && <PageIcon name={dialog.icon} className="size-6" />}
      title={t(dialog.title, { name: title })}
      description={dialog.body ? t(dialog.body) : ""}
      confirmLabel={t(dialog.confirm.label)}
      cancelLabel={tPages("cancel")}
      disabled={from.length > 0}
      onConfirm={async () => {
        await perform(deleteEntry, { params: { id } });
        toast({ title: t(dialog.toast!), variant: "success" });
        if (params.id === id) tools.go("list");
      }}
    >
      {from.length > 0 && (
        <>
          <Alert
            variant="danger"
            title={words("pointed-at", { count: from.length })}
            message={dialog.callout ? t(dialog.callout.body) : ""}
          />
          <ItemGroup separated>
            {from.map(({ fromEntryId = "", fromTitle, fromStatus, fieldKey }) => (
              <Item key={`${fromEntryId}/${fieldKey}`} size="sm">
                <ItemContent>
                  <ItemTitle>
                    <span dir="auto">{fromTitle}</span>
                  </ItemTitle>
                  <ItemDescription>
                    {metaLine([fieldKey, statusChip(fromStatus, reading)?.label], { locale })}
                  </ItemDescription>
                </ItemContent>
                <ItemActions>
                  <Button asChild size="sm" variant="outline">
                    <Link href={viewHref("detail", { id: fromEntryId })} onClick={onClose}>
                      {words("open")}
                    </Link>
                  </Button>
                </ItemActions>
              </Item>
            ))}
          </ItemGroup>
        </>
      )}
    </ConfirmDialog>
  );
}
