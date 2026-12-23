"use client";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { Item, ItemContent, ItemDescription, ItemGroup, ItemTitle } from "@/components/ui/item";
import { Modal, ModalBody, ModalFooter } from "@/components/ui/modal";
import { setFeatures } from "@/lib/api/generated/quarkino-operations";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { DialogHeading } from "@/lib/pages/PageDialogs";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import { everyFeature, labelOf, type Feature } from "./features";

/** Why a feature stays on, and what has to go off before it can. */
export function RefusedDialog({ record, onClose }: CustomDialogProps) {
  const { config, offered, reading, t, tools } = usePage();
  const { words } = reading;
  const feature = record as Feature;
  const { record: features = [] } = useRecord<readonly Feature[]>(everyFeature);
  const dialog = config.dialogs.refused!;

  return (
    <Modal isOpen onClose={onClose} layout="sections">
      <DialogHeading
        dialog={dialog}
        values={{ name: labelOf(feature.key, feature.label, words) }}
      />
      <ModalBody scroll className="flex flex-col gap-4">
        {feature.core ? (
          <p className="text-theme-sm text-foreground">{words("core-body")}</p>
        ) : (
          <>
            <p className="text-theme-sm text-foreground">{words("needed-body")}</p>
            <ItemGroup separated aria-label={words("needed")}>
              {feature.inUseBy.map((key) => (
                <Item key={key}>
                  <ItemContent>
                    <ItemTitle>
                      <span dir="auto">
                        {labelOf(key, features.find((one) => one.key === key)?.label, words)}
                      </span>
                    </ItemTitle>
                    <ItemDescription>
                      <span dir="ltr">{key}</span>
                    </ItemDescription>
                  </ItemContent>
                </Item>
              ))}
            </ItemGroup>
          </>
        )}
      </ModalBody>
      <ModalFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          {t(dialog.confirm.label)}
        </Button>
        {!feature.core && offered(setFeatures) && (
          <Button type="button" onClick={() => tools.open("bulk")}>
            {words("several")}
          </Button>
        )}
      </ModalFooter>
    </Modal>
  );
}
