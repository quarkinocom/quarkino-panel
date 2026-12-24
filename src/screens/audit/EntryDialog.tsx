"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { CodeBlock } from "@/components/ui/code-block";
import { FactList } from "@/components/ui/fact-list";
import { Modal, ModalBody, ModalFooter } from "@/components/ui/modal";
import type { CellValue, CustomDialogProps } from "@/lib/pages/binding";
import { Cell } from "@/lib/pages/cells";
import { DialogHeading, Note } from "@/lib/pages/PageDialogs";
import { usePage } from "@/lib/pages/PageProvider";
import type { ColumnKind } from "@/lib/pages/schema";

import { actOf, detailsOf, kindOf, whoIs, type Entry } from "./audit";

/** One entry, as the list read it. Nothing here can be changed or deleted. */
export function EntryDialog({ record, onClose }: CustomDialogProps) {
  const entry = record as Entry;
  const { config, reading } = usePage();
  const tPages = useTranslations("pages");
  const { words } = reading;
  const details = detailsOf(entry.metadata);
  const facts: [id: string, kind: ColumnKind, value: CellValue][] = [
    ["f-id", "code", entry.id],
    ["f-when", "date", entry.createdAt],
    ["f-actor", "text", whoIs(entry.actor, entry.actorId, reading)],
    ["f-action", "text", actOf(entry.action, reading)],
    ["f-type", "text", kindOf(entry.targetType, entry.action, reading)],
    ["f-target", "code", entry.targetId],
  ];
  return (
    <Modal isOpen onClose={onClose} layout="sections">
      <DialogHeading
        dialog={config.dialogs.entry!}
        values={{
          name: `${actOf(entry.action, reading)} · ${kindOf(entry.targetType, entry.action, reading)}`,
        }}
      />
      <ModalBody scroll className="flex flex-col gap-5">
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
        {details ? (
          <CodeBlock label={words("f-metadata")} code={details} />
        ) : (
          <Note tone="info">{words("no-details")}</Note>
        )}
        <Note tone="info">{words("entry-note")}</Note>
      </ModalBody>
      <ModalFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          {words("close")}
        </Button>
      </ModalFooter>
    </Modal>
  );
}
