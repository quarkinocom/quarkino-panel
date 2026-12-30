"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { Alert } from "@/components/ui/alert";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { useToast } from "@/components/ui/toast";
import { isAppError } from "@/lib/api/app-error";
import { applyImportJob } from "@/lib/api/generated/quarkino-operations";
import type { Body } from "@/lib/api/shapes";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { Note } from "@/lib/pages/PageDialogs";
import { usePage } from "@/lib/pages/PageProvider";

import type { ApplyRequest, Mode } from "./imports";

/** So many rows in one go would keep other people waiting: the operator chooses, knowing it. */
const BLOCKING = "transfer.import.division.blocking_apply";

/**
 * The last step, and the one nothing undoes: it states what will be written
 * from the preview that was read, and waits for the word.
 */
export function ApplyDialog({ record, onClose }: CustomDialogProps) {
  const request = record as ApplyRequest;
  const { perform, t, reading } = usePage();
  const tPages = useTranslations("pages");
  const { words } = reading;
  const toast = useToast();
  const [blocking, setBlocking] = React.useState(false);
  const [way, setWay] = React.useState<Mode>("best_effort");
  const { counts } = request;
  const n = (value: number) => ({ n: value });
  const lines = [
    words("apply-created", n(counts.create)),
    words("apply-updated", n(counts.update)),
    words("apply-skipped", n(counts.skip)),
    ...(counts.error > 0 ? [words("apply-errors", n(counts.error))] : []),
  ];
  const apply = async (mode: Mode, acknowledged = false) => {
    await perform(applyImportJob, {
      params: { id: request.jobId },
      // In the worker: a dropped connection does not end it, and it can be stopped.
      query: { background: "true", ...(acknowledged && { acknowledgeBlocking: "true" }) },
      body: { previewToken: request.previewToken, mode } satisfies Body<"applyImportJob">,
    });
    request.started(mode);
    toast({ title: t("dialogs.apply.toast"), variant: "success" });
  };

  if (blocking) {
    return (
      <ConfirmDialog
        key="blocking"
        open
        onOpenChange={(open) => {
          if (!open) onClose();
        }}
        title={t("dialogs.applyPlaces.title")}
        description={t("dialogs.applyPlaces.body")}
        confirmLabel={t("dialogs.applyPlaces.confirm.label")}
        cancelLabel={tPages("cancel")}
        onConfirm={() => apply(way, way === "all_or_nothing")}
      >
        <div className="flex flex-col gap-3">
          <RadioGroup
            aria-label={words("mode")}
            orientation="vertical"
            value={way}
            onValueChange={(value) => setWay(value as Mode)}
          >
            <RadioGroupItem value="best_effort" appearance="card">
              <span className="font-medium">{words("big-best")}</span>
              <span className="text-foreground-muted block">{words("big-best-sub")}</span>
            </RadioGroupItem>
            <RadioGroupItem value="all_or_nothing" appearance="card">
              <span className="font-medium">{words("big-all")}</span>
              <span className="text-foreground-muted block">{words("big-all-sub")}</span>
            </RadioGroupItem>
          </RadioGroup>
          <Note tone="info">{t("dialogs.applyPlaces.callout.body")}</Note>
        </div>
      </ConfirmDialog>
    );
  }
  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      tone="danger"
      title={t("dialogs.apply.title")}
      description={words(request.mode === "best_effort" ? "best-effort" : "all-or-nothing")}
      confirmLabel={t("dialogs.apply.confirm.label")}
      cancelLabel={tPages("cancel")}
      typed={words("apply")}
      onConfirm={async () => {
        try {
          await apply(request.mode);
        } catch (error) {
          if (!isAppError(error) || error.key !== BLOCKING) throw error;
          setBlocking(true);
          // The question gives way to the choice, and is not closed.
          return new Promise<never>(() => {});
        }
      }}
    >
      <div className="flex flex-col gap-3">
        <p className="text-foreground font-medium">{words("apply-dry-title")}</p>
        <ul className="list-disc ps-5">
          {lines.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
        {request.mode === "all_or_nothing" && counts.error > 0 && (
          <Alert
            variant="warning"
            title={words("apply-nothing-title")}
            message={words("apply-nothing")}
          />
        )}
        <Alert
          variant="warning"
          title={words("apply-warn-title")}
          message={t("dialogs.apply.callout.body")}
        />
      </div>
    </ConfirmDialog>
  );
}
