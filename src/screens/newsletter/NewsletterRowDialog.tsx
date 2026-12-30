"use client";
import { useTranslations } from "next-intl";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { FactList } from "@/components/ui/fact-list";
import { Modal, ModalBody, ModalFooter } from "@/components/ui/modal";
import {
  getNewsletterSubscriber,
  unsubscribeNewsletterSubscriber,
} from "@/lib/api/generated/quarkino-operations";
import { usePersonHref } from "@/lib/navigation/usePersonHref";
import type { CellValue, CustomDialogProps, RecordSource } from "@/lib/pages/binding";
import { Cell } from "@/lib/pages/cells";
import { DialogHeading, Note } from "@/lib/pages/PageDialogs";
import { usePage, useRecord } from "@/lib/pages/PageProvider";
import type { ColumnKind } from "@/lib/pages/schema";

import { accountName, consentChip, mayLeave, sourceChip, type Subscriber } from "./consent";

/** One address by its id: what the server keeps now, over what the list was drawn from. */
const subscriberOf = (id: string): RecordSource<Subscriber> => ({
  operation: getNewsletterSubscriber,
  params: () => ({ id }),
});

/** The consent of one address, and the way out of it for whoever asked for one. */
export function NewsletterRowDialog({ record, onClose }: CustomDialogProps) {
  const listed = record as Subscriber;
  const { config, offered, reading, tools } = usePage();
  const read = useRecord(
    listed.id && offered(getNewsletterSubscriber) ? subscriberOf(listed.id) : undefined,
  );
  const subscriber = read.record ?? listed;
  const leaves = mayLeave(subscriber) && offered(unsubscribeNewsletterSubscriber);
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
        {leaves && <Note tone="info">{words("asked-to-leave")}</Note>}
        <Note tone="info">{words("row-note")}</Note>
      </ModalBody>
      <ModalFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          {words("close")}
        </Button>
        {leaves && (
          <Button
            type="button"
            variant="outline"
            onClick={() => tools.open("remove", subscriber, subscriber.email ?? "")}
          >
            {words("unsubscribe")}
          </Button>
        )}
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
