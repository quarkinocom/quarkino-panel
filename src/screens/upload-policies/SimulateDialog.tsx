"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Modal, ModalBody } from "@/components/ui/modal";
import { simulateUploadPolicy } from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body } from "@/lib/api/shapes";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { DialogHeading } from "@/lib/pages/PageDialogs";
import { PageForm } from "@/lib/pages/lazy-page-form";
import { usePage } from "@/lib/pages/PageProvider";

import { described } from "./described";

/** Asks about a file by its description, and stays open for the next one. */
export function SimulateDialog({ record, onClose }: CustomDialogProps) {
  const { config, perform, reading, t } = usePage();
  const { words } = reading;
  const tPages = useTranslations("pages");
  const [answered, setAnswered] = React.useState<{
    file: string;
    answer: Answer<"simulateUploadPolicy">;
  } | null>(null);
  const dialog = config.dialogs.simulate!;
  const { id } = record as { id: string };

  return (
    <Modal isOpen onClose={onClose} layout="sections">
      <DialogHeading dialog={dialog} />
      <ModalBody scroll className="flex flex-col gap-5">
        <PageForm
          // The contract asks for all three.
          groups={[
            {
              id: "file",
              fields: (dialog.fields ?? []).map((field) => ({ ...field, required: true as const })),
            },
          ]}
          bindings={described}
          submitLabel={t(dialog.confirm.label)}
          successMessage={t(dialog.toast!)}
          cancel={
            <Button type="button" variant="outline" onClick={onClose}>
              {tPages("cancel")}
            </Button>
          }
          onSubmit={async (values) => {
            setAnswered(null);
            const body = values as Body<"simulateUploadPolicy">;
            const answer = (await perform(simulateUploadPolicy, {
              params: { id },
              body,
            })) as Answer<"simulateUploadPolicy">;
            setAnswered({ file: body.originalName, answer });
          }}
        />
        {/* There before the answer is, so the answer is heard when it comes. */}
        <div role="status" className="empty:hidden">
          {answered && (
            <Alert
              variant={answered.answer.accepted ? "success" : "danger"}
              title={words(answered.answer.accepted ? "would" : "would-not", {
                file: answered.file,
              })}
              message={answered.answer.refusal?.message ?? words("would-body")}
            />
          )}
        </div>
        {answered && answered.answer.checksNotEvaluated.length > 0 && (
          <div className="text-theme-sm text-foreground-muted">
            <p className="text-foreground font-medium">{words("not-checked")}</p>
            <ul className="mt-2 list-disc ps-5">
              {answered.answer.checksNotEvaluated.map(({ key, message }) => (
                <li key={key} dir="auto">
                  {message}
                </li>
              ))}
            </ul>
          </div>
        )}
      </ModalBody>
    </Modal>
  );
}
