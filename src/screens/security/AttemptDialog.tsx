"use client";
import { useTranslations } from "next-intl";
import Link from "next/link";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { FactList } from "@/components/ui/fact-list";
import { Modal, ModalBody, ModalFooter } from "@/components/ui/modal";
import { createIpBlock } from "@/lib/api/generated/quarkino-operations";
import type { CellValue, CustomDialogProps } from "@/lib/pages/binding";
import { Cell } from "@/lib/pages/cells";
import { DialogHeading, Note } from "@/lib/pages/PageDialogs";
import { usePage } from "@/lib/pages/PageProvider";
import type { ColumnKind } from "@/lib/pages/schema";

import { resultChip, signalChips, whereOf, type Attempt, methodLabel } from "./security";

/** Everything recorded of one try, and what can be done about where it came from. */
export function AttemptDialog({ record, onClose }: CustomDialogProps) {
  const attempt = record as Attempt;
  const { config, offered, reading, tools, viewHref } = usePage();
  const tPages = useTranslations("pages");
  const { words } = reading;
  const facts: [id: string, kind: ColumnKind, value: CellValue][] = [
    ["result", "chip", resultChip(attempt, reading)],
    ["when", "date", attempt.at],
    ["where", "text", whereOf(attempt, reading)],
    ["method", "text", methodLabel(attempt.method, words)],
    ["address", "code", attempt.ipAddress],
    ["browser", "code", attempt.userAgent],
    ["signals", "chips", signalChips(attempt, reading)],
  ];
  return (
    <Modal isOpen onClose={onClose} layout="sections">
      <DialogHeading dialog={config.dialogs.attempt!} values={{ name: attempt.email }} />
      <ModalBody scroll className="flex flex-col gap-5">
        <FactList
          items={facts.map(([id, kind, value]) => ({
            id,
            label: words(id),
            value:
              !value || (Array.isArray(value) && value.length === 0) ? undefined : (
                <Cell kind={kind} value={value} />
              ),
            missingReason: tPages("not-set"),
          }))}
        />
        <Note tone="info">{words("attempt-note")}</Note>
      </ModalBody>
      <ModalFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          {words("close")}
        </Button>
        <Button asChild variant="outline">
          <Link
            href={`${viewHref("attempts")}?${new URLSearchParams({ q: attempt.email })}`}
            onClick={onClose}
          >
            {words("same-email")}
          </Link>
        </Button>
        {attempt.ipAddress && offered(createIpBlock) && (
          <Button type="button" onClick={() => tools.open("block", attempt, attempt.ipAddress!)}>
            {words("block-address")}
          </Button>
        )}
      </ModalFooter>
    </Modal>
  );
}
