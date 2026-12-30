"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Modal, ModalBody } from "@/components/ui/modal";
import { SchemaForm } from "@/components/ui/schema-form";
import { SkeletonText } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { saveTranslations } from "@/lib/api/generated/quarkino-operations";
import type { Body } from "@/lib/api/shapes";
import { ReadFailure } from "@/lib/pages/blocks";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { registerPageFields } from "@/lib/pages/fields";
import { DialogHeading } from "@/lib/pages/PageDialogs";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import {
  calledBy,
  formOf,
  heldIn,
  languageName,
  otherLanguages,
  standingIn,
  wordsOf,
  wipedIn,
  writeWords,
  type AskedWords,
  type Kind,
  type Translated,
} from "./translation";
import { useTranslationReading } from "./useTranslationReading";

registerPageFields();

/**
 * A dialog that writes one record's words in one language at a time, opened on
 * what is there now. `id` is the dialog in the page's config, `entity` what the
 * core calls the record, and the dialog is opened with the record itself.
 */
export function translateDialog(id: string, entity: Kind, clear = "clearTranslation") {
  return function TranslateDialog({ record: asked, onClose }: CustomDialogProps) {
    const subject = asked as Translated;
    const name = calledBy(subject);
    const { config, perform, t, tools } = usePage();
    const reading = useTranslationReading();
    const tPages = useTranslations("pages");
    const dialog = config.dialogs[id]!;
    const { record, error, refetch } = useRecord(wordsOf(entity, subject.id));
    const [picked, setPicked] = React.useState(subject.language);
    const languages = record ? otherLanguages(record) : [];
    const language = languages.find((one) => one === picked) ?? languages[0];

    const body = () => {
      if (!record)
        return error ? (
          <ReadFailure error={error} onRetry={() => void refetch()} />
        ) : (
          <SkeletonText lines={4} />
        );
      if (!language) return <p>{reading.words("one-language")}</p>;
      return (
        <div className="flex flex-col gap-5">
          <div role="group" aria-label={reading.words("language")} className="flex flex-wrap gap-2">
            {languages.map((one) => (
              <Button
                key={one}
                type="button"
                size="sm"
                variant={one === language ? "primary" : "outline"}
                aria-pressed={one === language}
                onClick={() => setPicked(one)}
              >
                {languageName(one, reading)}
              </Button>
            ))}
          </div>
          <SchemaForm
            key={language}
            fields={formOf(record, language, reading)}
            defaultValues={heldIn(record, language)}
            submitLabel={t(dialog.confirm.label)}
            successMessage={t(dialog.toast!)}
            cancel={
              <Button type="button" variant="outline" onClick={onClose}>
                {tPages("cancel")}
              </Button>
            }
            onSubmit={async (values) => {
              await writeWords(perform, record, language, values);
              onClose();
            }}
          />
          {standingIn(record, language) !== "missing" && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="self-start"
              onClick={() =>
                tools.open(clear, { ...subject, entity, language } satisfies AskedWords, name)
              }
            >
              {reading.words("clear-one", { language: languageName(language, reading) })}
            </Button>
          )}
        </div>
      );
    };

    return (
      <Modal isOpen onClose={onClose} layout="sections">
        <DialogHeading dialog={dialog} values={{ name }} />
        <ModalBody scroll>{body()}</ModalBody>
      </Modal>
    );
  };
}

/** Empties every word a record has in one language: readers then see the default one. */
export function ClearTranslationDialog({ record: asked, onClose }: CustomDialogProps) {
  const subject = asked as AskedWords;
  const { perform, t } = usePage();
  const tPages = useTranslations("pages");
  const reading = useTranslationReading();
  const toast = useToast();
  const { record } = useRecord(wordsOf(subject.entity, subject.id));
  const values = {
    name: calledBy(subject),
    language: languageName(subject.language, reading),
  };
  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      tone="danger"
      title={t("dialogs.clearTranslation.title", values)}
      description={t("dialogs.clearTranslation.body", values)}
      confirmLabel={t("dialogs.clearTranslation.confirm.label")}
      cancelLabel={tPages("cancel")}
      disabled={!record}
      onConfirm={async () => {
        await perform(saveTranslations, {
          params: { entityType: subject.entity, id: subject.id },
          body: {
            locale: subject.language,
            values: wipedIn(record!, subject.language),
          } satisfies Body<"saveTranslations">,
        });
        toast({ title: t("dialogs.clearTranslation.toast"), variant: "success" });
      }}
    />
  );
}
