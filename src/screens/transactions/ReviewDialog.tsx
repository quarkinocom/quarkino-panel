"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { FactList } from "@/components/ui/fact-list";
import { Modal, ModalBody, ModalFooter } from "@/components/ui/modal";
import { readPaymentTransactionReceipt } from "@/lib/api/generated/quarkino-operations";
import type { CellValue, CustomDialogProps } from "@/lib/pages/binding";
import { Cell } from "@/lib/pages/cells";
import { DialogHeading, Note } from "@/lib/pages/PageDialogs";
import { usePage } from "@/lib/pages/PageProvider";
import type { ColumnKind } from "@/lib/pages/schema";

import { payerOf, status, type Payment } from "./payment";

/**
 * What the server recorded of one payment, the receipt to download, and the
 * two decisions. There is no read of a single payment: this is the row.
 */
export function ReviewDialog({ record, onClose }: CustomDialogProps) {
  const payment = record as Payment;
  const { config, offered, perform, reading, tools } = usePage();
  const tPages = useTranslations("pages");
  const { words } = reading;
  const claimed = payment.status === "CLAIMED";
  const facts: [id: string, kind: ColumnKind, value: CellValue][] = [
    ["status", "chip", status(payment, reading)],
    ["amount", "money", reading.money(payment.amountMinor, payment.currencyCode)],
    ["for", "text", [payment.relatedType, payment.relatedId].filter(Boolean).join(" ")],
    ["payer", "text", payerOf(payment, reading)],
    ["provider", "text", payment.methodKey ?? payment.providerKey],
    ["bank-ref", "code", payment.bankRef],
    ["claimed-at", "date", payment.claimedAt],
    ["flag", "text", payment.opsFlag],
    ["reason", "text", payment.reason],
  ];
  return (
    <Modal isOpen onClose={onClose} layout="sections">
      <DialogHeading
        dialog={config.dialogs.review!}
        values={{ name: payment.trackingCode ?? payment.id }}
      />
      <ModalBody scroll className="flex flex-col gap-5">
        <FactList
          items={facts.map(([id, kind, value]) => ({
            id,
            label: words(id),
            value: value ? <Cell kind={kind} value={value} /> : undefined,
            missingReason: tPages("not-set"),
          }))}
        />
        {payment.receiptAssetId && offered(readPaymentTransactionReceipt) && (
          <div className="flex flex-col gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => perform(readPaymentTransactionReceipt, { params: { id: payment.id } })}
            >
              {words("download")}
            </Button>
            <Note tone="info">{words("receipt-note")}</Note>
          </div>
        )}
      </ModalBody>
      <ModalFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          {words("close")}
        </Button>
        {claimed && (
          <>
            <Button
              type="button"
              variant="outline"
              onClick={() => tools.open("reject", payment, payment.trackingCode ?? payment.id)}
            >
              {words("reject")}
            </Button>
            <Button
              type="button"
              onClick={() => tools.open("confirm", payment, payment.trackingCode ?? payment.id)}
            >
              {words("confirm")}
            </Button>
          </>
        )}
      </ModalFooter>
    </Modal>
  );
}
