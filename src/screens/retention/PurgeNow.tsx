"use client";
import { useTranslations } from "next-intl";
import Link from "next/link";
import * as React from "react";

import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Modal, ModalBody, ModalFooter, ModalHeader } from "@/components/ui/modal";
import { isAppError } from "@/lib/api/app-error";
import { listAuditLogs, purgeRetentionNow } from "@/lib/api/generated/quarkino-operations";
import { formatDateTime } from "@/lib/format";
import { SectionCard } from "@/lib/pages/block-card";
import { Note } from "@/lib/pages/PageDialogs";
import { usePage } from "@/lib/pages/PageProvider";

import { takenOver } from "../orders/DialogForm";
import type { Dry, Purged } from "./retention";

/** What each purge records in the audit log, where a failed one can be followed. */
const RECORDED = "retention.purge";

/** The server failed on the way and does not say how far it got. */
function NotFinished({ onClose }: { onClose: () => void }) {
  const { offered, reading } = usePage();
  const { words } = reading;
  return (
    <Modal isOpen onClose={onClose} layout="sections">
      <ModalHeader title={words("failed-title")} />
      <ModalBody>
        <Note tone="danger">
          <strong className="block font-medium">{words("failed-part")}</strong>
          {words("failed-body")}
        </Note>
      </ModalBody>
      <ModalFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          {words("close")}
        </Button>
        {offered(listAuditLogs) && (
          <Button asChild>
            <Link href={`/system/audit?${new URLSearchParams({ "f.action": RECORDED })}`}>
              {words("failed-audit")}
            </Link>
          </Button>
        )}
      </ModalFooter>
    </Modal>
  );
}

/**
 * Runs the scheduled purge now, over the same windows, after the preview has
 * been read. It deletes for good, so it names what the preview counted, table
 * by table, and hands on what the answer says was deleted.
 */
export function PurgeNow({
  counted,
  onPurged,
}: {
  counted: Dry;
  onPurged: (purged: Purged) => void;
}) {
  const { offered, perform, reading } = usePage();
  const { words, locale } = reading;
  const tPages = useTranslations("pages");
  const [state, setState] = React.useState<"asking" | "failed" | null>(null);

  if (!offered(purgeRetentionNow)) return null;

  const direct = counted.rows.filter(({ count }) => (count ?? 0) > 0);
  const cascaded = counted.rows.reduce((sum, row) => sum + (row.cascaded ?? 0), 0);

  const purge = async () => {
    try {
      onPurged((await perform(purgeRetentionNow)) as Purged);
    } catch (error) {
      // A refusal deleted nothing and says why. A failure may have deleted part.
      if (!isAppError(error) || (error.status ?? 0) < 500) throw error;
      setState("failed");
      return takenOver();
    }
  };

  return (
    <SectionCard title={words("purge-now")}>
      <div className="flex flex-col gap-3">
        <p className="text-theme-sm text-foreground-muted leading-prose">
          {words("purge-now-help")}
        </p>
        <div>
          <Button type="button" variant="danger" size="sm" onClick={() => setState("asking")}>
            {words("purge-now")}
          </Button>
        </div>
        {state === "asking" && (
          <ConfirmDialog
            open
            onOpenChange={(open) => {
              if (!open) setState(null);
            }}
            tone="danger"
            title={words("purge-title")}
            description={words("purge-body")}
            confirmLabel={words("purge-confirm")}
            cancelLabel={tPages("cancel")}
            onConfirm={purge}
          >
            <div className="text-theme-sm text-foreground flex flex-col gap-2">
              <p className="font-medium">
                {words("purge-preview", { when: formatDateTime(counted.runAt, { locale }) })}
              </p>
              <ul className="flex list-disc flex-col gap-1 ps-5">
                {direct.map(({ model, owner, count }) => (
                  <li key={`${owner}/${model}`}>
                    {words("purge-line", { count: count ?? 0, table: model })}
                  </li>
                ))}
                {cascaded > 0 && <li>{words("purge-cascade", { count: cascaded })}</li>}
              </ul>
            </div>
            <Note tone="info">{words("purge-note")}</Note>
          </ConfirmDialog>
        )}
        {state === "failed" && <NotFinished onClose={() => setState(null)} />}
      </div>
    </SectionCard>
  );
}
