"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { MediaField } from "@/components/fields/MediaField";
import { FieldServicesProvider, type FieldServices } from "@/components/fields/services";
import { Button } from "@/components/ui/button";
import { Modal, ModalBody, ModalFooter } from "@/components/ui/modal";
import { UploadList } from "@/components/ui/upload-list";
import { uploadMedia } from "@/lib/api/generated/quarkino-operations";
import type { Answer } from "@/lib/api/shapes";
import type { FieldMetadata } from "@/lib/forms/types";
import type { MediaAsset } from "@/lib/media/policy";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { DialogHeading, Note } from "@/lib/pages/PageDialogs";
import { usePage } from "@/lib/pages/PageProvider";

import { pictureOf, type Asset } from "./media";

const nothing = () => {};

/** Sends files to the library as they are chosen, and lists the ones that arrived. */
export function UploadDialog({ onClose }: CustomDialogProps) {
  const { config, perform, reading, t } = usePage();
  const { words } = reading;
  const tCommon = useTranslations("common.actions");
  const [arrived, setArrived] = React.useState<readonly Asset[]>([]);
  const dialog = config.dialogs.upload!;

  const send = React.useRef(perform);
  React.useEffect(() => {
    send.current = perform;
  });

  // One request holds one file, and the next waits for it, whatever became of it.
  const last = React.useRef<Promise<unknown>>(Promise.resolve());
  const services = React.useMemo<FieldServices>(
    () => ({
      upload: (file) => {
        const next = last.current.then(async () => {
          const body = new FormData();
          body.append("file", file);
          return ((await send.current(uploadMedia, { body })) as Answer<"uploadMedia">).asset;
        });
        last.current = next.catch(nothing);
        return next;
      },
    }),
    [],
  );

  const field: FieldMetadata = {
    key: "file",
    type: "GALLERY",
    label: words("files"),
    required: false,
  };

  return (
    <Modal isOpen onClose={onClose} layout="sections">
      <DialogHeading dialog={dialog} />
      <ModalBody scroll className="flex flex-col gap-5">
        {dialog.callout && <Note tone={dialog.callout.tone}>{t(dialog.callout.body)}</Note>}
        <FieldServicesProvider services={services}>
          <MediaField
            collection
            field={field}
            path={field.key}
            // Never its own: a file here is in the library, and leaving a list
            // would not take it out of there.
            value={null}
            onChange={(next) => {
              const files = (next ?? []) as MediaAsset[] as Asset[];
              setArrived((current) => [
                ...current.filter(({ id }) => !files.some((file) => file.id === id)),
                ...files,
              ]);
            }}
            onBlur={nothing}
          />
        </FieldServicesProvider>
        <div role="status" className="flex flex-col gap-3 empty:hidden">
          {arrived.length > 0 && (
            <>
              <p className="text-theme-sm text-foreground font-medium">
                {words("sent", { count: arrived.length })}
              </p>
              <UploadList
                items={arrived.map((asset) => ({
                  id: asset.id,
                  name: asset.originalName,
                  size: asset.sizeBytes,
                  preview: pictureOf(asset, "thumb") ?? undefined,
                  kind: asset.kind,
                }))}
              />
            </>
          )}
        </div>
      </ModalBody>
      <ModalFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          {tCommon("close")}
        </Button>
      </ModalFooter>
    </Modal>
  );
}
