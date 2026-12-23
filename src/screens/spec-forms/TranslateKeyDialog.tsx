"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { Modal, ModalBody } from "@/components/ui/modal";
import { SchemaForm } from "@/components/ui/schema-form";
import { locales } from "@/i18n/config";
import { setSpecFormKeyTranslation } from "@/lib/api/generated/quarkino-operations";
import type { Body } from "@/lib/api/shapes";
import { formatLanguage } from "@/lib/format";
import type { FieldMetadata, FormValues } from "@/lib/forms/types";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { registerPageFields } from "@/lib/pages/fields";
import { DialogHeading } from "@/lib/pages/PageDialogs";
import { usePage } from "@/lib/pages/PageProvider";

import type { KeyRow } from "./spec-forms";

registerPageFields();

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");

/**
 * One key in another language. Each option has a box of its own, so nobody has
 * to type the option it stands for: the server refuses one it does not know.
 */
export function TranslateKeyDialog({ record, onClose }: CustomDialogProps) {
  const key = record as KeyRow;
  const { config, perform, reading, t } = usePage();
  const tPages = useTranslations("pages");
  const dialog = config.dialogs.translateKey!;

  const fields: FieldMetadata[] = [
    {
      key: "locale",
      type: "SELECT",
      label: t("dialogs.translateKey.fields.loc.label"),
      required: true,
      config: {
        options: locales.map((locale) => ({
          value: locale,
          label: formatLanguage(locale, reading),
        })),
      },
    },
    {
      key: "label",
      type: "TEXT",
      label: t("dialogs.translateKey.fields.label.label"),
      required: true,
    },
    ...(key.unit
      ? [{ key: "unit", type: "TEXT", label: reading.words("unit"), required: false }]
      : []),
    ...(key.options.length > 0
      ? [
          {
            key: "options",
            type: "GROUP",
            label: t("dialogs.translateKey.fields.opts.label"),
            help: t("dialogs.translateKey.fields.opts.help"),
            required: false,
            // By place and not by text: an option may hold a dot, which is a path here.
            fields: key.options.map((option, index) => ({
              key: `o${index}`,
              type: "TEXT",
              label: option,
              required: false,
            })),
          },
        ]
      : []),
  ];

  const send = async (values: FormValues) => {
    const typed = (values.options ?? {}) as FormValues;
    const options = Object.fromEntries(
      key.options.flatMap((option, index) => {
        const label = text(typed[`o${index}`]);
        return label ? [[option, label] as const] : [];
      }),
    );
    await perform(setSpecFormKeyTranslation, {
      params: { groupId: key.groupId, keyId: key.id, locale: text(values.locale) },
      body: {
        label: text(values.label),
        ...(text(values.unit) ? { unit: text(values.unit) } : {}),
        ...(Object.keys(options).length > 0 ? { options } : {}),
      } satisfies Body<"setSpecFormKeyTranslation">,
    });
    onClose();
  };

  return (
    <Modal isOpen onClose={onClose} layout="sections">
      <DialogHeading dialog={dialog} values={{ name: key.label }} />
      <ModalBody scroll>
        <SchemaForm
          fields={fields}
          submitLabel={t(dialog.confirm.label)}
          successMessage={t(dialog.toast!)}
          cancel={
            <Button type="button" variant="outline" onClick={onClose}>
              {tPages("cancel")}
            </Button>
          }
          onSubmit={send}
        />
      </ModalBody>
    </Modal>
  );
}
