"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { useToast } from "@/components/ui/toast";
import { deleteShippingCarrier, deleteShippingZone } from "@/lib/api/generated/quarkino-operations";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { PageIcon } from "@/lib/pages/icons";
import { usePage } from "@/lib/pages/PageProvider";

import { zoneName, type Carrier, type Zone } from "./shipping";

/** Neither comes back, so the name or the key is typed. */
function TypedDelete({
  id,
  name,
  typed,
  onDelete,
  onClose,
}: {
  id: "deleteZone" | "deleteCarrier";
  name: string;
  typed: string;
  onDelete: () => Promise<unknown>;
  onClose: () => void;
}) {
  const { t } = usePage();
  const tPages = useTranslations("pages");
  const toast = useToast();
  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      tone="danger"
      icon={<PageIcon name="trash" className="size-6" />}
      title={t(`dialogs.${id}.title`, { name })}
      description={t(`dialogs.${id}.body`)}
      confirmLabel={t(`dialogs.${id}.confirm.label`)}
      cancelLabel={tPages("cancel")}
      typed={typed}
      onConfirm={async () => {
        await onDelete();
        toast({ title: t(`dialogs.${id}.toast`), variant: "success" });
      }}
    />
  );
}

export function DeleteZoneDialog({ record, onClose }: CustomDialogProps) {
  const zone = record as Zone;
  const { id } = zone;
  const { perform, reading } = usePage();
  const name = zoneName(zone, reading);
  return (
    <TypedDelete
      id="deleteZone"
      name={name}
      typed={name.trim()}
      onDelete={() => perform(deleteShippingZone, { params: { id } })}
      onClose={onClose}
    />
  );
}

export function DeleteCarrierDialog({ record, onClose }: CustomDialogProps) {
  const { id, key, name } = record as Carrier;
  const { params, perform, tools } = usePage();
  return (
    <TypedDelete
      id="deleteCarrier"
      name={name}
      typed={key}
      onDelete={async () => {
        await perform(deleteShippingCarrier, { params: { id } });
        // From its own page there is nothing left to stand on.
        if (params.id) tools.go("hub");
      }}
      onClose={onClose}
    />
  );
}
