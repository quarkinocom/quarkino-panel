"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Modal, ModalBody, ModalFooter } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { isAppError } from "@/lib/api/app-error";
import {
  estimateBulkTranslation,
  startBulkTranslation,
} from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body } from "@/lib/api/shapes";
import { formatList } from "@/lib/format";
import type { CustomDialogProps, Reading } from "@/lib/pages/binding";
import { DialogHeading, Note } from "@/lib/pages/PageDialogs";
import { usePage } from "@/lib/pages/PageProvider";

import { useLastRun } from "./LastRun";
import { REFUSED_RUNS, type RefusedRun } from "./run-refused";
import { languageName, type Asked, type Estimate } from "./translation";

export interface Quote {
  asked: Asked;
  estimate: Estimate;
}

/** What the money buys, one sentence each. What is nothing is not said. */
function linesOf({ asked, estimate }: Quote, reading: Reading): string[] {
  const { words, money, locale } = reading;
  const { currencyCode } = estimate;
  const left = (reason: Estimate["skipped"][number]["reason"]) =>
    estimate.skipped.filter((one) => one.reason === reason).length;
  const done = left("already_translated");
  const empty = left("nothing_translatable");
  const held = left("published_needs_publish");
  return [
    words("quote-entries", { count: estimate.translatable }),
    words("quote-into", {
      languages: formatList(
        estimate.targetLocales.map((code) => languageName(code, reading)),
        { locale },
      ),
    }),
    ...(done > 0 ? [words("quote-done", { count: done })] : []),
    ...(empty > 0 ? [words("quote-empty", { count: empty })] : []),
    ...(held > 0 ? [words("quote-held", { count: held })] : []),
    ...(estimate.calls > 0 ? [words("quote-calls", { count: estimate.calls })] : []),
    words("quote-units", { count: estimate.units, free: estimate.memoryUnits }),
    ...(estimate.providerConfigured
      ? [
          words("quote-cost", {
            cost: money(estimate.estimatedCostMinor, currencyCode),
            saved: money(estimate.estimatedAvoidedCostMinor, currencyCode),
          }),
        ]
      : []),
    ...(asked.force ? [words("quote-force")] : []),
  ];
}

/** The price, and the button that pays it. The run is charged at what is shown, or refused. */
export function QuoteDialog({ record, onClose }: CustomDialogProps) {
  const { config, perform, reading, t, tools } = usePage();
  const { words } = reading;
  const tPages = useTranslations("pages");
  const toast = useToast();
  const [, keep] = useLastRun();
  const [quote, setQuote] = React.useState(record as Quote);
  const [moved, setMoved] = React.useState(false);
  const [failure, setFailure] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const dialog = config.dialogs.quote!;
  const { asked, estimate } = quote;
  const ready = estimate.providerConfigured && estimate.translatable > 0;

  const start = async () => {
    setBusy(true);
    setFailure(null);
    try {
      const { id } = (await perform(startBulkTranslation, {
        body: {
          ...asked,
          quotedCostMinor: estimate.estimatedCostMinor,
          quotedUnits: estimate.units,
        } satisfies Body<"startBulkTranslation">,
      })) as Answer<"startBulkTranslation">;
      keep(id);
      toast({ title: t(dialog.toast ?? dialog.confirm.label), variant: "success" });
      onClose();
      tools.go("run", { id });
    } catch (error) {
      if (!isAppError(error)) throw error;
      const refused = error.key && REFUSED_RUNS[error.key];
      if (refused)
        return tools.open(refused, { ...quote, reason: error.message } satisfies RefusedRun);
      if (error.key !== "translation_bulk.quote_expired") return setFailure(error.message);
      try {
        const next = (await perform(estimateBulkTranslation, { body: asked })) as Estimate;
        setQuote({ asked, estimate: next });
        setMoved(true);
      } catch (again) {
        if (!isAppError(again)) throw again;
        setFailure(again.message);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal isOpen onClose={onClose} layout="sections">
      <DialogHeading dialog={dialog} />
      <ModalBody scroll className="flex flex-col gap-5">
        <ul
          aria-label={words("estimate")}
          className="text-theme-sm text-foreground flex list-disc flex-col gap-2 ps-5"
        >
          {linesOf(quote, reading).map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
        <div role="status" className="flex flex-col gap-3 empty:hidden">
          {moved && dialog.callout && (
            <Note tone={dialog.callout.tone}>{t(dialog.callout.body)}</Note>
          )}
        </div>
        {!estimate.providerConfigured && (
          <Alert variant="warning" title={words("unpriced")} message={words("unpriced-body")} />
        )}
        {estimate.translatable === 0 && (
          <Alert
            variant="info"
            title={words("nothing-to-do")}
            message={words("nothing-to-do-body")}
          />
        )}
        {failure && <Alert variant="danger" title={tPages("not-saved")} message={failure} />}
      </ModalBody>
      <ModalFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          {tPages("cancel")}
        </Button>
        <Button type="button" loading={busy} disabled={!ready} onClick={() => void start()}>
          {t(dialog.confirm.label)}
        </Button>
      </ModalFooter>
    </Modal>
  );
}
