"use client";
import { Button } from "@/components/ui/button";
import { Item, ItemContent, ItemDescription, ItemGroup, ItemTitle } from "@/components/ui/item";
import { Modal, ModalBody, ModalFooter } from "@/components/ui/modal";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { DialogHeading } from "@/lib/pages/PageDialogs";
import { usePage } from "@/lib/pages/PageProvider";

import { fieldName, kindName, type Translatables } from "./translation";

/** What this operator may translate, with the fields of each. */
export function KindsDialog({ record, onClose }: CustomDialogProps) {
  const { config, reading } = usePage();
  const { words } = reading;
  return (
    <Modal isOpen onClose={onClose} layout="sections">
      <DialogHeading dialog={config.dialogs.kinds!} />
      <ModalBody scroll className="flex flex-col gap-4">
        <ItemGroup separated>
          {(record as Translatables).map(({ entityType, translatedAs, fields }) => (
            <Item key={entityType}>
              <ItemContent>
                <ItemTitle>
                  {entityType === "entry" ? words("entries") : kindName(entityType, reading)}
                </ItemTitle>
                <ItemDescription>
                  <bdi>{entityType}</bdi>
                  {" · "}
                  {translatedAs === "rows"
                    ? words("kind-entries")
                    : fields.map(({ field }) => fieldName(field, reading)).join(" · ")}
                </ItemDescription>
              </ItemContent>
            </Item>
          ))}
        </ItemGroup>
        <p className="text-theme-sm text-foreground-muted">{words("kinds-note")}</p>
      </ModalBody>
      <ModalFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          {words("close")}
        </Button>
      </ModalFooter>
    </Modal>
  );
}
