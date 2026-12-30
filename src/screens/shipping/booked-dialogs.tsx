"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { isAppError } from "@/lib/api/app-error";
import type { Operation } from "@/lib/api/operations";
import { updateShippingMethod, updateShippingSlot } from "@/lib/api/generated/quarkino-operations";
import type { Body } from "@/lib/api/shapes";
import type { CustomDialogProps, Refusal } from "@/lib/pages/binding";
import { usePage } from "@/lib/pages/PageProvider";
import { RefusalDialog } from "@/lib/pages/RefusalDialog";

import { isOn, slotName, type Method, type Slot } from "./shipping";

/**
 * A delivery is still to come, so nothing was deleted: the server's sentence,
 * and the way to stop new bookings instead.
 */
function Booked({
  refusal,
  id,
  name,
  operation,
  params,
  onClose,
}: {
  refusal: Refusal<Method | Slot>;
  id: "deleteMethod" | "deleteSlot";
  name: string;
  operation: Operation;
  params: Record<string, string>;
  onClose: () => void;
}) {
  const { config, offered, perform, t } = usePage();
  const tPages = useTranslations("pages");
  const toast = useToast();
  const [sending, setSending] = React.useState(false);
  const [failure, setFailure] = React.useState<string | null>(null);
  const dialog = config.dialogs[id]!;
  const switchOff = async () => {
    setSending(true);
    setFailure(null);
    try {
      const body: Body<"updateShippingMethod"> & Body<"updateShippingSlot"> = { enabled: false };
      await perform(operation, { params, body });
      toast({ title: t(dialog.toast!), variant: "success" });
      onClose();
    } catch (error) {
      if (!isAppError(error)) throw error;
      setFailure(error.message);
      setSending(false);
    }
  };
  return (
    <RefusalDialog
      dialog={dialog}
      values={{ name }}
      error={refusal.error}
      onClose={onClose}
      action={
        isOn(refusal.record) &&
        offered(operation) && (
          <Button type="button" loading={sending} onClick={() => void switchOff()}>
            {t(dialog.confirm.label)}
          </Button>
        )
      }
    >
      {failure !== null && (
        <div role="alert">
          <Alert variant="danger" title={tPages("not-saved")} message={failure} />
        </div>
      )}
    </RefusalDialog>
  );
}

export function MethodBookedDialog({ record, onClose }: CustomDialogProps) {
  const refusal = record as Refusal<Method>;
  return (
    <Booked
      refusal={refusal}
      id="deleteMethod"
      name={refusal.record.title}
      operation={updateShippingMethod}
      params={{ id: refusal.record.id }}
      onClose={onClose}
    />
  );
}

export function SlotBookedDialog({ record, onClose }: CustomDialogProps) {
  const refusal = record as Refusal<Slot>;
  return (
    <Booked
      refusal={refusal}
      id="deleteSlot"
      name={slotName(refusal.record)}
      operation={updateShippingSlot}
      params={{ slotId: refusal.record.id }}
      onClose={onClose}
    />
  );
}
