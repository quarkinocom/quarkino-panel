"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { FactList } from "@/components/ui/fact-list";
import { Modal, ModalBody, ModalFooter } from "@/components/ui/modal";
import { RelativeTime } from "@/components/ui/relative-time";
import { SkeletonText } from "@/components/ui/skeleton";
import { getNotificationDelivery } from "@/lib/api/generated/quarkino-operations";
import type { Answer } from "@/lib/api/shapes";
import type { CellValue, CustomDialogProps } from "@/lib/pages/binding";
import { ReadFailure } from "@/lib/pages/blocks";
import { Cell, Chips } from "@/lib/pages/cells";
import { DialogHeading, Note } from "@/lib/pages/PageDialogs";
import { usePage, useRecord } from "@/lib/pages/PageProvider";
import type { ColumnKind } from "@/lib/pages/schema";

import {
  audienceOf,
  failureOf,
  outcomeChip,
  statusChips,
  tryDetail,
  type Delivery,
  type DeliveryDetail,
} from "./deliveries";

function Facts({ delivery }: { delivery: DeliveryDetail }) {
  const { reading } = usePage();
  const { words } = reading;
  const tPages = useTranslations("pages");
  const { originType, originId, failureClass, error } = delivery;
  const facts: [id: string, kind: ColumnKind, value: CellValue][] = [
    ["status", "chips", statusChips(delivery, reading)],
    ["recipient", "code", delivery.recipient],
    ["language", "code", delivery.locale],
    ["audience", "text", audienceOf(delivery.audience, reading)],
    ["origin", "code", [originType, originId].filter(Boolean).join(" · ")],
    ["failure", "text", failureClass && failureOf(failureClass, reading)],
    ["error", "text", error],
  ];
  return (
    <FactList
      items={facts.map(([id, kind, value]) => ({
        id,
        label: words(`delivery.${id}`),
        value: value ? <Cell kind={kind} value={value} /> : undefined,
        missingReason: tPages("not-set"),
      }))}
    />
  );
}

function Tries({ tries }: { tries: DeliveryDetail["attemptLog"] }) {
  const { reading } = usePage();
  const { words } = reading;
  const id = React.useId();
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <h3 id={id} className="text-theme-sm text-foreground font-medium">
        {words("delivery.tries")}
      </h3>
      {tries.length === 0 ? (
        <p className="text-theme-sm text-foreground-muted">{words("delivery.no-tries")}</p>
      ) : (
        <ol className="flex flex-col gap-4">
          {tries.map((one, index) => (
            <li key={index} className="border-border flex flex-col gap-1 border-s-2 ps-3.5">
              <span className="flex flex-wrap items-center gap-2">
                <bdi className="text-theme-sm text-foreground font-medium">{one.channelType}</bdi>
                <Chips chips={[outcomeChip(one, reading)]} />
                <span className="text-theme-xs text-foreground-muted">
                  <RelativeTime value={one.createdAt} />
                </span>
              </span>
              <span className="text-theme-sm text-foreground-muted">
                {words("try", { step: one.routePosition + 1, number: one.attemptNumber })}
                {" · "}
                {tryDetail(one, reading)}
              </span>
              {one.error && (
                <span dir="auto" className="text-theme-sm text-foreground wrap-anywhere">
                  {one.error}
                </span>
              )}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

/** One message that left, and each try at it. What it said is kept nowhere. */
export function DeliveryDialog({ record, onClose }: CustomDialogProps) {
  const { id, eventKey } = record as Delivery;
  const { config, reading, t } = usePage();
  const dialog = config.dialogs.delivery!;
  const read = useRecord<DeliveryDetail>({
    operation: getNotificationDelivery,
    params: () => ({ id }),
    pick: (answer: Answer<"getNotificationDelivery">) => answer.delivery,
  });

  return (
    <Modal isOpen onClose={onClose} layout="sections">
      <DialogHeading dialog={dialog} values={{ name: eventKey }} />
      <ModalBody scroll className="flex flex-col gap-6">
        {read.record ? (
          <>
            <Facts delivery={read.record} />
            <Tries tries={read.record.attemptLog} />
            <Note tone="info">{reading.words("delivery.no-resend")}</Note>
          </>
        ) : read.error ? (
          <ReadFailure error={read.error} onRetry={() => void read.refetch()} />
        ) : (
          <SkeletonText lines={6} />
        )}
      </ModalBody>
      <ModalFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          {t(dialog.confirm.label)}
        </Button>
      </ModalFooter>
    </Modal>
  );
}
