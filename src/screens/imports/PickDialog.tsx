"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { Modal, ModalBody, ModalFooter } from "@/components/ui/modal";
import { NativeSelect } from "@/components/ui/native-select";
import { SkeletonText } from "@/components/ui/skeleton";
import { listImporters } from "@/lib/api/generated/quarkino-operations";
import type { Answer } from "@/lib/api/shapes";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { ReadFailure } from "@/lib/pages/blocks";
import { DialogHeading } from "@/lib/pages/PageDialogs";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import { importerWords, type Importer } from "./imports";

/**
 * The header's upload: an upload is for one import, so it asks which, and goes
 * on to that import's own page. Nothing is sent from here.
 */
export function PickDialog({ onClose }: CustomDialogProps) {
  const { config, reading, t, tools } = usePage();
  const { words } = reading;
  const tPages = useTranslations("pages");
  const dialog = config.dialogs.pick!;
  const all = useRecord<Importer[]>({
    operation: listImporters,
    pick: (answer: Answer<"listImporters">) => answer.importers ?? [],
  });
  const [key, setKey] = React.useState("");
  const field = dialog.fields?.[0];

  const body = () => {
    if (all.error && !all.record) {
      return <ReadFailure error={all.error} onRetry={() => void all.refetch()} />;
    }
    if (!all.record) return <SkeletonText lines={2} />;
    return (
      <FormField label={field ? t(field.label) : ""} required>
        <NativeSelect value={key} onChange={(event) => setKey(event.target.value)}>
          <option value="" />
          {all.record.flatMap((importer) =>
            importer.key ? (
              <option key={importer.key} value={importer.key}>
                {importerWords.label(importer.key, importer.label, words)}
              </option>
            ) : (
              []
            ),
          )}
        </NativeSelect>
      </FormField>
    );
  };

  return (
    <Modal isOpen onClose={onClose} layout="sections">
      <DialogHeading dialog={dialog} />
      <ModalBody>{body()}</ModalBody>
      <ModalFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          {tPages("cancel")}
        </Button>
        <Button
          type="button"
          disabled={!key}
          onClick={() => {
            onClose();
            tools.go("upload", { key });
          }}
        >
          {t(dialog.confirm.label)}
        </Button>
      </ModalFooter>
    </Modal>
  );
}
