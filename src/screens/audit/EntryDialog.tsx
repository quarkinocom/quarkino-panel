"use client";
import Link from "next/link";
import { useTranslations } from "next-intl";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { CodeBlock } from "@/components/ui/code-block";
import { FactList } from "@/components/ui/fact-list";
import { Modal, ModalBody, ModalFooter } from "@/components/ui/modal";
import {
  getAuditLog,
  getOrganization,
  listSupportVisits,
} from "@/lib/api/generated/quarkino-operations";
import type { Answer } from "@/lib/api/shapes";
import { formatBytes, isoDayIn } from "@/lib/format";
import type { CellValue, CustomDialogProps, RecordSource } from "@/lib/pages/binding";
import { Cell } from "@/lib/pages/cells";
import { DialogHeading, Note } from "@/lib/pages/PageDialogs";
import { usePage, useRecord } from "@/lib/pages/PageProvider";
import type { ColumnKind } from "@/lib/pages/schema";

import {
  actOf,
  detailsOf,
  kindOf,
  recordedOf,
  whoIs,
  type Act,
  type Entry,
  type FullEntry,
} from "./audit";

type Fact = [id: string, kind: ColumnKind, value: CellValue, missing?: string];

const CAUSES: ReadonlySet<unknown> = new Set([
  "operator",
  "owner",
  "redaction",
  "purge",
  "erasure",
]);

const isListed = (record: Entry | Act): record is Entry => "createdAt" in record;

/** Read by its id: only then does it say in which organisation it was recorded. */
const useEntry = (id: string) => {
  const readable = usePage().offered(getAuditLog);
  return useRecord<FullEntry>(
    React.useMemo<RecordSource<FullEntry> | undefined>(
      () =>
        readable
          ? {
              operation: getAuditLog,
              params: () => ({ id }),
              pick: (answer: Answer<"getAuditLog">) => answer.log,
            }
          : undefined,
      [readable, id],
    ),
  ).record;
};

const useOrganisation = (id: string | undefined) => {
  const readable = usePage().offered(getOrganization);
  const { record } = useRecord<Answer<"getOrganization">["organization"]>(
    React.useMemo(
      () =>
        readable && id
          ? {
              operation: getOrganization,
              params: () => ({ id }),
              pick: (answer: Answer<"getOrganization">) => answer.organization,
            }
          : undefined,
      [readable, id],
    ),
  );
  return record?.name;
};

/** The blocks a deleted row of a page took with it: the log is the only place left that holds them. */
function GoneBlocks({ blocks }: { blocks: readonly unknown[] }) {
  const { words } = usePage().reading;
  return (
    <div className="flex flex-col gap-3">
      <p className="text-theme-sm text-foreground font-medium">
        {words("gone-blocks", { count: blocks.length })}
      </p>
      <ul className="text-theme-sm text-foreground-muted flex list-disc flex-col gap-1 ps-5">
        {blocks.map((one, index) => {
          const { blockTypeId, column, sortOrder } = recordedOf(one);
          return (
            <li key={index}>
              <Cell kind="code" value={typeof blockTypeId === "string" ? blockTypeId : null} />
              {typeof column === "number" && typeof sortOrder === "number" && (
                // The server counts from nought, and a person from one.
                <span>{words("gone-place", { column: column + 1, place: sortOrder + 1 })}</span>
              )}
            </li>
          );
        })}
      </ul>
      <CodeBlock label={words("gone-held")} code={JSON.stringify(blocks, null, 2)} />
      <Note tone="info">{words("gone-note")}</Note>
    </div>
  );
}

/**
 * One entry, as it was recorded: from the log's list, or an act of a visit.
 * Nothing here can be changed or deleted.
 */
export function EntryDialog({ record, onClose }: CustomDialogProps) {
  const row = record as Entry | Act;
  const { config, offered, reading, viewHref } = usePage();
  const tPages = useTranslations("pages");
  const { locale, words } = reading;
  const full = useEntry(row.id);
  const organisation = useOrganisation(full?.organizationId);
  const entry: Entry | FullEntry | undefined = full ?? (isListed(row) ? row : undefined);

  const name = entry?.actionLabel ?? actOf(row.action, reading);
  const at = isListed(row) ? row.createdAt : row.at;
  const recorded = recordedOf(row.metadata);
  const details = detailsOf(row.metadata);
  const operator = entry?.impersonator;
  const file = row.action === "media.deleted" || row.action === "media.force_deleted";
  const gone =
    row.action === "entry_row.write" && Array.isArray(recorded.destroyed) ? recorded.destroyed : [];

  const facts: Fact[] = [
    ["f-id", "code", row.id],
    ["f-when", "date", at],
    ...(entry
      ? [["f-actor", "text", whoIs(entry.actor, entry.actorId, reading)] satisfies Fact]
      : []),
    ...(operator ? [["f-operator", "text", operator.displayName] satisfies Fact] : []),
    ...(full
      ? [
          [
            "f-organisation",
            organisation ? "text" : "code",
            organisation ?? full.organizationId,
          ] satisfies Fact,
        ]
      : []),
    ["f-code", "code", row.action],
    ["f-type", "text", kindOf(row.targetType, row.action, reading)],
    ["f-target", "code", row.targetId],
    ...(file
      ? ([
          [
            "f-cause",
            "text",
            CAUSES.has(recorded.cause)
              ? words(`cause.${String(recorded.cause)}`)
              : typeof recorded.cause === "string"
                ? recorded.cause
                : null,
          ],
          ["f-file-type", "code", typeof recorded.mimeType === "string" ? recorded.mimeType : null],
          [
            "f-file-size",
            "text",
            typeof recorded.sizeBytes === "number"
              ? formatBytes(recorded.sizeBytes, { locale })
              : null,
          ],
          [
            "f-file-name",
            "text",
            typeof recorded.originalName === "string" ? recorded.originalName : null,
            words("file-name-none"),
          ],
        ] satisfies Fact[])
      : []),
    ...(typeof recorded.shape === "string" && gone.length > 0
      ? [["f-shape", "code", recorded.shape] satisfies Fact]
      : []),
  ];
  const day = isoDayIn(at);

  return (
    <Modal isOpen onClose={onClose} layout="sections">
      <DialogHeading dialog={config.dialogs.entry!} values={{ name }} />
      <ModalBody scroll className="flex flex-col gap-5">
        <FactList
          items={facts.map(([id, kind, value, missing]) => ({
            id,
            label: words(id),
            value:
              value === null || value === undefined || value === "" ? undefined : (
                <Cell kind={kind} value={value} />
              ),
            missingReason: missing ?? tPages("not-set"),
          }))}
        />
        {operator && entry?.actorId && offered(listSupportVisits) && (
          <Button asChild variant="outline" className="self-start">
            <Link
              href={`${viewHref("visits")}?${new URLSearchParams({
                "f.operatorId": operator.id,
                "f.subjectId": entry.actorId,
                from: day,
                to: day,
              })}`}
            >
              {words("same-day-visits", { name: operator.displayName })}
            </Link>
          </Button>
        )}
        {gone.length > 0 ? (
          <GoneBlocks blocks={gone} />
        ) : details ? (
          <CodeBlock label={words("f-metadata")} code={details} />
        ) : (
          <Note tone="info">{words("no-details")}</Note>
        )}
        <Note tone="info">{words(file ? "file-note" : "entry-note")}</Note>
      </ModalBody>
      <ModalFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          {words("close")}
        </Button>
      </ModalFooter>
    </Modal>
  );
}
