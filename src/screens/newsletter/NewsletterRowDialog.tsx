"use client";
import { useTranslations } from "next-intl";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { FactList } from "@/components/ui/fact-list";
import { Modal, ModalBody, ModalFooter } from "@/components/ui/modal";
import { usePersonHref } from "@/lib/navigation/usePersonHref";
import type { CellValue, CustomDialogProps } from "@/lib/pages/binding";
import { Cell } from "@/lib/pages/cells";
import { DialogHeading, Note } from "@/lib/pages/PageDialogs";
import { usePage } from "@/lib/pages/PageProvider";
import type { ColumnKind } from "@/lib/pages/schema";

import { accountName, consentChip, sourceChip, type Subscriber } from "./consent";

/** The consent of one address, as far as the list knows it. */
export function NewsletterRowDialog({ record, onClose }: CustomDialogProps) {
  const subscriber = record as Subscriber;
  const { config, reading } = usePage();
  const tPages = useTranslations("pages");
  const { words } = reading;
  const facts: [id: string, kind: ColumnKind, value: CellValue][] = [
    ["consent", "chip", consentChip(subscriber.consentStatus, reading)],
    ["source", "chip", sourceChip(subscriber.source, reading)],
    ["account", "text", accountName(subscriber, reading)],
    ["joined", "date", subscriber.createdAt],
    ["confirmed", "date", subscriber.confirmedAt],
    ["left", "date", subscriber.unsubscribedAt],
  ];
  const personHref = usePersonHref();
  const accountHref =
    subscriber.user && !subscriber.user.deleted ? personHref(subscriber.user.id) : null;
  return (
    <Modal isOpen onClose={onClose} layout="sections">
      <DialogHeading dialog={config.dialogs.row!} values={{ name: subscriber.email ?? "" }} />
      <ModalBody scroll className="flex flex-col gap-5">
        <FactList
          items={facts.map(([id, kind, value]) => ({
            id,
            label: words(id),
            value: value ? <Cell kind={kind} value={value} /> : undefined,
            missingReason: tPages("not-set"),
          }))}
        />
        <Note tone="info">{words("row-note")}</Note>
      </ModalBody>
      <ModalFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          {words("close")}
        </Button>
        {accountHref && (
          <Button asChild>
            <Link href={accountHref} onClick={onClose}>
              {words("open-account")}
            </Link>
          </Button>
        )}
      </ModalFooter>
    </Modal>
  );
}
