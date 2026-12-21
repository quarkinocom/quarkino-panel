"use client";
import * as React from "react";

import { SecretOnce } from "@/components/ui/secret-once";
import { mintOrderPaymentLink } from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body } from "@/lib/api/shapes";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { usePage } from "@/lib/pages/PageProvider";

import { linkFields } from "./dialog-fields";
import { DialogForm } from "./DialogForm";
import type { ListedOrder } from "./orders";

/** Makes a link, and shows its token the one time the server does. */
export function LinkDialog({ record, onClose }: CustomDialogProps) {
  const { id, orderNumber } = record as ListedOrder;
  const { perform, reading } = usePage();
  const [token, setToken] = React.useState<string | null>(null);
  if (token !== null) {
    return (
      <SecretOnce
        secret={token}
        title={reading.words("token-title", { number: orderNumber })}
        onDone={onClose}
      />
    );
  }
  return (
    <DialogForm
      id="mintLink"
      values={{ name: orderNumber }}
      bindings={linkFields}
      initial={{ ttlHours: 72, replaceExisting: true }}
      onClose={onClose}
      onSubmit={async (values) => {
        const hours = Number(values.ttlHours);
        const body: Body<"mintOrderPaymentLink"> = {
          replaceExisting: values.replaceExisting === true,
          ...(hours > 0 ? { ttlHours: hours } : {}),
        };
        const { link } = (await perform(mintOrderPaymentLink, {
          params: { id },
          body,
        })) as Answer<"mintOrderPaymentLink">;
        setToken(link.token);
      }}
    />
  );
}
