"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { DropZone } from "@/components/ui/drop-zone";
import { Modal, ModalBody, ModalFooter } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { isAppError } from "@/lib/api/app-error";
import { importGlossaryTerms } from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body } from "@/lib/api/shapes";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { DialogHeading, Note } from "@/lib/pages/PageDialogs";
import { usePage } from "@/lib/pages/PageProvider";

import { MAX_ROWS, readGlossary, type ImportRow, type Problem } from "./csv";

interface Read {
  name: string;
  rows: ImportRow[];
  problems: Problem[];
}

/** More than this many problems are one problem: the wrong file. */
const TOLD = 10;

/** Reads a file here and sends its rows, once nothing in it would be refused. */
export function ImportDialog({ onClose }: CustomDialogProps) {
  const { config, perform, reading, t } = usePage();
  const { words } = reading;
  const tPages = useTranslations("pages");
  const toast = useToast();
  const input = React.useRef<HTMLInputElement>(null);
  const [read, setRead] = React.useState<Read | null>(null);
  const [failure, setFailure] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const dialog = config.dialogs.import!;

  const take = async (file: File | undefined) => {
    if (!file) return;
    setFailure(null);
    try {
      setRead({ name: file.name, ...readGlossary(await file.text()) });
    } catch {
      setRead(null);
      setFailure(words("file-unreadable"));
    }
  };

  const send = async () => {
    if (!read) return;
    setBusy(true);
    setFailure(null);
    try {
      const { created, updated } = (await perform(importGlossaryTerms, {
        body: { rows: read.rows } satisfies Body<"importGlossaryTerms">,
      })) as Answer<"importGlossaryTerms">;
      toast({
        title: t(dialog.toast ?? dialog.confirm.label),
        description: words("imported", { created, updated }),
        variant: "success",
      });
      onClose();
    } catch (error) {
      if (!isAppError(error)) throw error;
      // It names a row from zero, and a file's own rows are under its heading.
      const [at, reason] = Object.entries(error.fields ?? {})[0] ?? [];
      const row = at && /^rows\.(\d+)/.exec(at)?.[1];
      setFailure(
        row && reason ? words("row-refused", { row: Number(row) + 1, reason }) : error.message,
      );
    } finally {
      setBusy(false);
    }
  };

  const bare = read?.rows.filter(({ targets }) => !targets).length ?? 0;
  const untold = (read?.problems.length ?? 0) - TOLD;
  const ready = read !== null && read.problems.length === 0;
  return (
    <Modal isOpen onClose={onClose} layout="sections">
      <DialogHeading dialog={dialog} />
      <ModalBody scroll className="flex flex-col gap-5">
        {dialog.callout && <Note tone={dialog.callout.tone}>{t(dialog.callout.body)}</Note>}
        <DropZone
          onFiles={(files) => void take(files[0])}
          label={words("file")}
          activeLabel={words("file-drop")}
          description={words("file-help", { max: MAX_ROWS })}
        >
          {/* form-primitive-escape: not a control — what a browser opens a file
              picker from, driven by the button beside it. */}
          <input
            ref={input}
            type="file"
            accept=".csv,text/csv"
            aria-hidden="true"
            tabIndex={-1}
            className="sr-only"
            onChange={(event) => {
              void take(event.target.files?.[0]);
              // The same file, corrected, is a change too.
              event.target.value = "";
            }}
          />
          <Button type="button" size="sm" variant="outline" onClick={() => input.current?.click()}>
            {words("file-choose")}
          </Button>
        </DropZone>
        <div role="status" className="flex flex-col gap-3 empty:hidden">
          {read && ready && (
            <p className="text-theme-sm text-foreground font-medium">
              {words("file-rows", { count: read.rows.length, name: read.name })}
              {bare > 0 && (
                <span className="text-foreground-muted block font-normal">
                  {words("file-bare", { count: bare })}
                </span>
              )}
            </p>
          )}
          {read && !ready && (
            <Alert
              variant="danger"
              title={words("file-bad")}
              message={
                <ul className="flex list-disc flex-col gap-1 ps-5">
                  {read.problems.slice(0, TOLD).map(({ key, values }) => (
                    <li key={`${key}:${JSON.stringify(values)}`}>{words(key, values)}</li>
                  ))}
                  {untold > 0 && <li>{words("file-more", { count: untold })}</li>}
                </ul>
              }
            />
          )}
        </div>
        {failure && <Alert variant="danger" title={tPages("not-saved")} message={failure} />}
      </ModalBody>
      <ModalFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          {tPages("cancel")}
        </Button>
        <Button type="button" loading={busy} disabled={!ready} onClick={() => void send()}>
          {t(dialog.confirm.label)}
        </Button>
      </ModalFooter>
    </Modal>
  );
}
