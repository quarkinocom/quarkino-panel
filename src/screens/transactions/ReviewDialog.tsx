"use client";
import { useTranslations } from "next-intl";
import Link from "next/link";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { FactList } from "@/components/ui/fact-list";
import { Modal, ModalBody, ModalFooter } from "@/components/ui/modal";
import {
  confirmPaymentTransaction,
  getOrder,
  getWalletDeposit,
  readPaymentTransactionReceipt,
  rejectPaymentTransaction,
} from "@/lib/api/generated/quarkino-operations";
import type { Answer } from "@/lib/api/shapes";
import { usePersonHref } from "@/lib/navigation/usePersonHref";
import type { CellValue, CustomDialogProps, RecordSource } from "@/lib/pages/binding";
import { Cell } from "@/lib/pages/cells";
import { useChoices } from "@/lib/pages/choices";
import { DialogHeading, Note } from "@/lib/pages/PageDialogs";
import { usePage, useRecord } from "@/lib/pages/PageProvider";
import type { ColumnKind } from "@/lib/pages/schema";

import {
  decidable,
  flagChip,
  paidFor,
  payerOf,
  status,
  unanswered,
  wayNames,
  type Payment,
} from "./payment";

const WAYS = [{ id: "way", choices: wayNames }];

/** The order's own number, which the payment does not carry. */
function useOrderNumber({ relatedType, relatedId }: Payment): string | null {
  const { offered } = usePage();
  const readable = relatedType === "order" && relatedId && offered(getOrder);
  const { record } = useRecord<{ orderNumber?: string | null }>(
    React.useMemo<RecordSource<{ orderNumber?: string | null }> | undefined>(
      () =>
        readable
          ? {
              operation: getOrder,
              params: () => ({ id: relatedId! }),
              pick: (answer: Answer<"getOrder">) => answer.order,
            }
          : undefined,
      [readable, relatedId],
    ),
  );
  return record?.orderNumber ?? null;
}

/**
 * What the server recorded of one payment, the receipt to download, and what
 * its state leaves to decide. There is no read of a single payment: this is the row.
 */
export function ReviewDialog({ record, onClose }: CustomDialogProps) {
  const payment = record as Payment;
  const { config, offered, perform, reading, tools } = usePage();
  const tPages = useTranslations("pages");
  const { words } = reading;
  const { byId } = useChoices(WAYS);
  const orderNumber = useOrderNumber(payment);
  const personHref = usePersonHref();
  const way = payment.methodKey ?? payment.providerKey;
  const name = payment.trackingCode ?? payment.id;
  const silent = unanswered(payment);
  const { opsFlag, relatedId, relatedType } = payment;

  const facts: [id: string, kind: ColumnKind, value: CellValue][] = [
    ["status", "chip", status(payment, reading)],
    ["flag", "chip", flagChip(payment, reading)],
    ["amount", "money", reading.money(payment.amountMinor, payment.currencyCode)],
    [
      "for",
      "text",
      orderNumber ? words("order-number", { number: orderNumber }) : paidFor(payment, reading),
    ],
    ["payer", "text", payerOf(payment, reading)],
    ["provider", "text", byId.way?.find(({ value }) => value === way)?.label ?? way],
    ["bank-ref", "code", payment.bankRef],
    ["provider-ref", "code", payment.providerRef],
    ["claimed-at", "date", payment.claimedAt],
    ["reason", "text", silent ? null : payment.reason],
  ];
  const payerHref = payment.user && !payment.user.deleted ? personHref(payment.user.id) : null;
  const links = [
    relatedType === "order" && relatedId && offered(getOrder)
      ? { href: `/commerce/orders/${relatedId}`, label: words("open-order") }
      : null,
    relatedType === "wallet_deposit" && relatedId && offered(getWalletDeposit)
      ? { href: `/commerce/wallet-deposits/${relatedId}`, label: words("open-deposit") }
      : null,
    payerHref ? { href: payerHref, label: words("open-payer") } : null,
  ].flatMap((link) => link ?? []);
  const decisions = silent
    ? { no: ["unflag", "take-off"], yes: ["askAgain", "ask"] }
    : decidable(payment)
      ? { no: ["reject", "reject"], yes: ["confirm", "confirm"] }
      : null;

  return (
    <Modal isOpen onClose={onClose} layout="sections">
      <DialogHeading dialog={config.dialogs.review!} values={{ name }} />
      <ModalBody scroll className="flex flex-col gap-5">
        {silent && (
          <>
            {payment.reason && <Note tone="warning">{payment.reason}</Note>}
            <Note tone="info">{words("ask-note")}</Note>
          </>
        )}
        {opsFlag === "payments.disputed" && (
          <Note tone="danger">
            <strong className="block font-medium">{words("disputed-title")}</strong>
            {words("disputed")}
          </Note>
        )}
        {opsFlag === "payments.dispute_lost" && (
          <Note tone="danger">
            <strong className="block font-medium">{words("lost-title")}</strong>
            {words("lost")}
          </Note>
        )}
        <FactList
          items={facts.map(([id, kind, value]) => ({
            id,
            label: words(id),
            value: value ? <Cell kind={kind} value={value} /> : undefined,
            missingReason: tPages("not-set"),
          }))}
        />
        {links.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {links.map(({ href, label }) => (
              <Button key={href} asChild variant="outline" size="sm">
                <Link href={href}>{label}</Link>
              </Button>
            ))}
          </div>
        )}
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
        {payment.status === "CLAIMED" && (
          <Note tone="info">{words(payment.receiptAssetId ? "compare" : "no-receipt")}</Note>
        )}
      </ModalBody>
      <ModalFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          {words("close")}
        </Button>
        {decisions && offered(rejectPaymentTransaction) && (
          <Button
            type="button"
            variant="outline"
            onClick={() => tools.open(decisions.no[0]!, payment, name)}
          >
            {words(decisions.no[1]!)}
          </Button>
        )}
        {decisions && offered(confirmPaymentTransaction) && (
          <Button type="button" onClick={() => tools.open(decisions.yes[0]!, payment, name)}>
            {words(decisions.yes[1]!)}
          </Button>
        )}
      </ModalFooter>
    </Modal>
  );
}
