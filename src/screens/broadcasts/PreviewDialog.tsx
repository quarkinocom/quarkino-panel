"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { FactList } from "@/components/ui/fact-list";
import { Modal, ModalBody, ModalFooter } from "@/components/ui/modal";
import { isAppError } from "@/lib/api/app-error";
import { previewBroadcast } from "@/lib/api/generated/quarkino-operations";
import type { Answer } from "@/lib/api/shapes";
import { localeNames, locales } from "@/i18n/config";
import { formatNumber } from "@/lib/format";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { DialogHeading, Note } from "@/lib/pages/PageDialogs";
import { usePage } from "@/lib/pages/PageProvider";

import { localesOf, type Listed } from "./broadcasts";

/**
 * One real message to the operator, in a language they pick, and what the
 * contract says about the whole audience. Each button is one send.
 */
export function PreviewDialog({ record, onClose }: CustomDialogProps) {
  const broadcast = record as Listed;
  const { config, perform, reading, t } = usePage();
  const tPages = useTranslations("pages");
  const { words, locale } = reading;
  const [busy, setBusy] = React.useState<string | null>(null);
  const [answer, setAnswer] = React.useState<Answer<"previewBroadcast"> | null>(null);
  const [problem, setProblem] = React.useState<string | null>(null);
  const written = localesOf(broadcast);
  const offered = locales.filter((one) => written.length === 0 || written.includes(one));

  const send = async (language: string) => {
    setBusy(language);
    setProblem(null);
    try {
      setAnswer(
        (await perform(previewBroadcast, {
          params: { id: broadcast.id },
          body: { locale: language },
        })) as Answer<"previewBroadcast">,
      );
    } catch (error) {
      setAnswer(null);
      setProblem(isAppError(error) ? error.message : words("test-failed"));
    } finally {
      setBusy(null);
    }
  };

  const estimate = answer?.estimate;
  const cost =
    estimate?.costMinor != null && estimate.currencyCode
      ? reading.money(estimate.costMinor, estimate.currencyCode)
      : words("cost-unknown");
  const sent = answer?.preview;
  return (
    <Modal isOpen onClose={onClose} layout="sections">
      <DialogHeading dialog={config.dialogs.preview!} values={{ name: broadcast.title }} />
      <ModalBody scroll className="flex flex-col gap-5">
        <Note tone="warning">{t("dialogs.preview.callout.body")}</Note>
        {problem && <Note tone="danger">{problem}</Note>}
        {sent && (
          <Note tone={sent.status === "QUEUED" ? "success" : "warning"}>
            {sent.status === "QUEUED"
              ? words("test-queued", { destination: sent.destination })
              : words("test-skipped", { reason: sent.error ?? "" })}
          </Note>
        )}
        {estimate && (
          <>
            <FactList
              items={[
                {
                  id: "recipients",
                  label: words("audience-today"),
                  value: formatNumber(estimate.recipients, { locale }),
                  missingReason: tPages("not-set"),
                },
                ...(estimate.unitsPerMessage != null
                  ? [
                      {
                        id: "parts",
                        label: words("parts"),
                        value: formatNumber(estimate.unitsPerMessage, { locale }),
                        missingReason: tPages("not-set"),
                      },
                    ]
                  : []),
                { id: "cost", label: words("cost"), value: cost, missingReason: tPages("not-set") },
              ]}
            />
            <p className="text-theme-xs text-foreground-muted">{words("audience-note")}</p>
          </>
        )}
      </ModalBody>
      <ModalFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          {words("close")}
        </Button>
        {offered.map((one) => (
          <Button
            key={one}
            type="button"
            loading={busy === one}
            disabled={busy !== null}
            onClick={() => void send(one)}
          >
            {t("dialogs.preview.confirm.label")}
            {offered.length > 1 ? ` · ${localeNames[one]}` : ""}
          </Button>
        ))}
      </ModalFooter>
    </Modal>
  );
}
