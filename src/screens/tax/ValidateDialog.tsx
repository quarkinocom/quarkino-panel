"use client";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { FactList } from "@/components/ui/fact-list";
import { Heading, HeadingLevelProvider } from "@/components/ui/heading-level";
import { Modal, ModalBody } from "@/components/ui/modal";
import { validateVatId } from "@/lib/api/generated/quarkino-operations";
import { useApi } from "@/lib/api/react/hooks";
import { useStepUpRun } from "@/lib/api/react/step-up";
import type { Answer } from "@/lib/api/shapes";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { Cell } from "@/lib/pages/cells";
import { PageForm } from "@/lib/pages/lazy-page-form";
import { DialogHeading } from "@/lib/pages/PageDialogs";
import { usePage } from "@/lib/pages/PageProvider";
import { useTranslations } from "next-intl";

import { sourceName, VALIDATED } from "./vat-source";

type Result = Answer<"validateVatId">;

/** Whether a number is well formed. Asked and shown, and kept nowhere. */
export function ValidateDialog({ onClose }: CustomDialogProps) {
  const { config, reading, t } = usePage();
  const { words } = reading;
  const tPages = useTranslations("pages");
  const api = useApi();
  const withStepUp = useStepUpRun();
  const [result, setResult] = React.useState<Result | null>(null);
  const dialog = config.dialogs.validate!;
  return (
    <Modal isOpen onClose={onClose} layout="sections">
      <DialogHeading dialog={dialog} />
      <ModalBody scroll className="flex flex-col gap-5">
        <PageForm
          groups={[{ id: "dialog", fields: dialog.fields ?? [] }]}
          bindings={VALIDATED}
          submitLabel={t(dialog.confirm.label)}
          successMessage={t(dialog.toast ?? dialog.confirm.label)}
          cancel={
            <Button type="button" variant="outline" onClick={onClose}>
              {tPages("close")}
            </Button>
          }
          onSubmit={async ({ vatId }) => {
            setResult(null);
            setResult(
              await withStepUp(() =>
                api.request<Result>({
                  method: validateVatId.method,
                  path: validateVatId.path,
                  body: { vatId: String(vatId).trim() },
                }),
              ),
            );
          }}
        />
        {result && (
          <HeadingLevelProvider level="nested">
            <div className="flex flex-col gap-3" aria-live="polite">
              <Heading className="text-foreground text-base font-semibold">
                {words("result")}
              </Heading>
              <FactList
                items={[
                  {
                    id: "form",
                    label: words("result-form"),
                    value: (
                      <Cell
                        kind="chip"
                        value={
                          result.valid
                            ? { label: words("result-valid"), tone: "success" }
                            : { label: words("result-invalid"), tone: "danger" }
                        }
                      />
                    ),
                    missingReason: tPages("not-set"),
                  },
                  {
                    id: "checksum",
                    label: words("result-checksum"),
                    value:
                      result.checksumVerified === undefined ? undefined : (
                        <Cell kind="bool" value={result.checksumVerified} />
                      ),
                    missingReason: tPages("not-set"),
                  },
                  {
                    id: "source",
                    label: words("result-source"),
                    value: sourceName(result.source, reading),
                    missingReason: tPages("not-set"),
                  },
                  {
                    id: "confirmed",
                    label: words("result-confirmed"),
                    value: <Cell kind="bool" value={result.confirmed} />,
                    missingReason: tPages("not-set"),
                  },
                  ...(result.registeredName
                    ? [
                        {
                          id: "name",
                          label: words("result-name"),
                          value: <bdi>{result.registeredName}</bdi>,
                          missingReason: tPages("not-set"),
                        },
                      ]
                    : []),
                ]}
              />
              <p className="text-theme-sm text-foreground-muted">{words("result-note")}</p>
            </div>
          </HeadingLevelProvider>
        )}
      </ModalBody>
    </Modal>
  );
}
