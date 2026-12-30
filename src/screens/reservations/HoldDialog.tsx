"use client";
import { useTranslations } from "next-intl";
import Link from "next/link";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { FactList } from "@/components/ui/fact-list";
import { Modal, ModalBody, ModalFooter } from "@/components/ui/modal";
import {
  convertReservation,
  extendReservation,
  getOrder,
  releaseReservation,
} from "@/lib/api/generated/quarkino-operations";
import type { CellValue, CustomDialogProps } from "@/lib/pages/binding";
import { Cell } from "@/lib/pages/cells";
import { DialogHeading, Note } from "@/lib/pages/PageDialogs";
import { usePage } from "@/lib/pages/PageProvider";
import type { ColumnKind } from "@/lib/pages/schema";

import {
  endsWithOrder,
  extendable,
  movable,
  orderOf,
  pieceOf,
  running as isRunning,
  type Hold,
} from "./hold";

/** What the server says of one hold. There is no read of a single one: this is its row. */
export function HoldDialog({ record, onClose }: CustomDialogProps) {
  const hold = record as Hold;
  const { config, offered, reading, tools } = usePage();
  const tPages = useTranslations("pages");
  const { words } = reading;
  const running = isRunning(hold);
  const order = orderOf(hold);
  const facts: [id: string, kind: ColumnKind, value: CellValue][] = [
    ["piece", "text", hold.title],
    ["reference", "code", hold.reference],
    ["quantity", "num", hold.quantity],
    ["held-by", "text", hold.holder.name],
    ["holder-kind", "text", words(hold.holder.kind)],
    ["email", "code", hold.holder.email],
    ["phone", "code", hold.holder.phone],
    ["status", "text", words(hold.status)],
    ["since", "date", hold.heldSince],
    endsWithOrder(hold) ? ["until", "text", words("no-end")] : ["until", "date", hold.expiresAt],
    ["extended", "num", hold.extensionCount],
  ];
  return (
    <Modal isOpen onClose={onClose} layout="sections">
      <DialogHeading dialog={config.dialogs.hold!} values={{ name: pieceOf(hold) }} />
      <ModalBody scroll className="flex flex-col gap-5">
        {endsWithOrder(hold) && <Note tone="info">{words("order-hold")}</Note>}
        <FactList
          items={facts.map(([id, kind, value]) => ({
            id,
            label: words(id),
            value:
              value === null || value === undefined || value === "" ? undefined : (
                <Cell kind={kind} value={value} />
              ),
            missingReason: tPages("not-set"),
          }))}
        />
      </ModalBody>
      <ModalFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          {words("close")}
        </Button>
        {order && offered(getOrder) && (
          <Button asChild variant="outline">
            <Link href={order}>{words(endsWithOrder(hold) ? "open-order" : "open-draft")}</Link>
          </Button>
        )}
        {running && offered(releaseReservation) && (
          <Button
            type="button"
            variant="outline"
            onClick={() => tools.open("release", hold, pieceOf(hold))}
          >
            {words("release")}
          </Button>
        )}
        {movable(hold) && offered(convertReservation) && (
          <Button
            type="button"
            variant="outline"
            onClick={() => tools.open("convert", hold, pieceOf(hold))}
          >
            {words("convert")}
          </Button>
        )}
        {extendable(hold) && offered(extendReservation) && (
          <Button type="button" onClick={() => tools.open("extend", hold, pieceOf(hold))}>
            {words("extend")}
          </Button>
        )}
      </ModalFooter>
    </Modal>
  );
}
