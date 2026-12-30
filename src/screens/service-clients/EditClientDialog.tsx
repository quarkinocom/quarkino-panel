"use client";
import * as React from "react";

import { updateServiceClient } from "@/lib/api/generated/quarkino-operations";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { usePage } from "@/lib/pages/PageProvider";

import { DialogForm } from "../orders/DialogForm";
import { editFields } from "./client-fields";
import { changesOf, type Client } from "./clients";

export function EditClientDialog({ record, onClose }: CustomDialogProps) {
  const client = record as Client;
  const { perform } = usePage();
  const fields = React.useMemo(() => editFields(client.scopes), [client.scopes]);
  return (
    <DialogForm
      id="edit"
      values={{ name: client.name }}
      bindings={fields}
      initial={{
        name: client.name,
        scopes: client.scopes,
        allowedIps: client.allowedIps,
        ratePerMinute: client.ratePerMinute,
        status: client.status,
      }}
      onClose={onClose}
      onSubmit={async (values) => {
        await perform(updateServiceClient, {
          params: { id: client.id },
          body: changesOf(values),
        });
        onClose();
      }}
    />
  );
}
