"use client";
import * as React from "react";

import { Button } from "@/components/ui/button";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
} from "@/components/ui/item";
import { Modal, ModalBody, ModalFooter } from "@/components/ui/modal";
import { SkeletonText } from "@/components/ui/skeleton";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { ReadFailure } from "@/lib/pages/blocks";
import { Chips } from "@/lib/pages/cells";
import { DialogHeading } from "@/lib/pages/PageDialogs";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import { everyKind, kindName, wayChip, type Kind } from "./stock";

/** The kinds a reason can have, and which way each moves the stock. */
export function KindsDialog({ onClose }: CustomDialogProps) {
  const { config, reading, t } = usePage();
  const { record, error, refetch } = useRecord<readonly Kind[]>(everyKind);
  const dialog = config.dialogs.kinds!;
  return (
    <Modal isOpen onClose={onClose} layout="sections">
      <DialogHeading dialog={dialog} />
      <ModalBody scroll>
        {record ? (
          <ItemGroup separated>
            {record.map((kind) => (
              <Item key={kind.key}>
                <ItemContent>
                  <ItemTitle>{kindName(kind.key, reading)}</ItemTitle>
                  <ItemDescription>
                    <bdi>{kind.key}</bdi>
                  </ItemDescription>
                </ItemContent>
                <ItemActions>
                  <Chips chips={[wayChip(kind, reading)]} />
                </ItemActions>
              </Item>
            ))}
          </ItemGroup>
        ) : error ? (
          <ReadFailure error={error} onRetry={() => void refetch()} />
        ) : (
          <SkeletonText lines={6} />
        )}
      </ModalBody>
      <ModalFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          {t(dialog.confirm.label)}
        </Button>
      </ModalFooter>
    </Modal>
  );
}
