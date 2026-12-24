"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { FactList } from "@/components/ui/fact-list";
import { Modal, ModalBody, ModalFooter } from "@/components/ui/modal";
import {
  convertReservation,
  extendReservation,
  releaseReservation,
} from "@/lib/api/generated/quarkino-operations";
import type { CellValue, CustomDialogProps } from "@/lib/pages/binding";
import { Cell } from "@/lib/pages/cells";
import { DialogHeading } from "@/lib/pages/PageDialogs";
import { usePage } from "@/lib/pages/PageProvider";
import type { ColumnKind } from "@/lib/pages/schema";

import { holderOf, movable, pieceOf, running as isRunning, type Hold } from "./hold";

/** What the server says of one hold. There is no read of a single one: this is its row. */
export function HoldDialog({ record, onClose }: CustomDialogProps) {
  const hold = record as Hold;
  const { config, offered, reading, tools } = usePage();
  const tPages = useTranslations("pages");
  const { words } = reading;
  const running = isRunning(hold);
  const facts: [id: string, kind: ColumnKind, value: CellValue][] = [
    ["piece", "text", hold.title],
    ["reference", "code", hold.reference],
    ["held-by", "text", words(hold.holder.kind)],
    ["email", "code", hold.holder.email],
    ["status", "text", words(hold.status)],
    ["until", "date", hold.expiresAt],
    ["quantity", "num", hold.quantity],
  ];
  return (
    <Modal isOpen onClose={onClose} layout="sections">
      <DialogHeading dialog={config.dialogs.hold!} values={{ name: pieceOf(hold) }} />
      <ModalBody scroll>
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
        {running && offered(extendReservation) && (
          <Button type="button" onClick={() => tools.open("extend", hold, pieceOf(hold))}>
            {words("extend")}
          </Button>
        )}
      </ModalFooter>
    </Modal>
  );
}
