"use client";
import { useTranslations } from "next-intl";
import Link from "next/link";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { Modal, ModalBody, ModalHeader } from "@/components/ui/modal";
import { SecretOnce } from "@/components/ui/secret-once";
import { mintOrderPaymentLink } from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body } from "@/lib/api/shapes";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { Note } from "@/lib/pages/PageDialogs";
import { usePage } from "@/lib/pages/PageProvider";

import { linkFields } from "./dialog-fields";
import { DialogForm, takenOver } from "./DialogForm";
import { amount, moment, type ListedOrder } from "./orders";

type Made = Answer<"mintOrderPaymentLink">["link"];

/** Makes a link, and shows the address to send the one time the server does. */
export function LinkDialog({ record, onClose }: CustomDialogProps) {
  const { id, orderNumber, currency } = record as ListedOrder;
  const { perform, reading } = usePage();
  const { words } = reading;
  const tPages = useTranslations("pages");
  const [made, setMade] = React.useState<Made | null>(null);
  if (made?.url) {
    return (
      <SecretOnce
        secret={made.url}
        title={words("link-title", {
          number: orderNumber,
          amount: amount(made.amountCents, currency, reading) ?? "",
          date: moment(made.expiresAt, reading) ?? "",
        })}
        onDone={onClose}
      />
    );
  }
  // No page of the shop's opens it yet, so there is nothing to copy or to send.
  if (made) {
    return (
      <Modal isOpen onClose={onClose} layout="sections">
        <ModalHeader title={words("link-no-path")} />
        <ModalBody className="flex flex-col gap-5">
          <Note tone="warning">{words("link-no-path-body")}</Note>
          <div className="flex flex-wrap gap-2">
            <Button asChild>
              <Link href="/system/settings">{words("open-settings")}</Link>
            </Button>
            <Button type="button" variant="outline" onClick={onClose}>
              {tPages("cancel")}
            </Button>
          </div>
        </ModalBody>
      </Modal>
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
        setMade(link);
        return takenOver();
      }}
    />
  );
}
