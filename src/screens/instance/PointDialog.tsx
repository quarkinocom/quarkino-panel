"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { FactList } from "@/components/ui/fact-list";
import { Item, ItemContent, ItemDescription, ItemGroup, ItemTitle } from "@/components/ui/item";
import { Modal, ModalBody, ModalFooter } from "@/components/ui/modal";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { Cell } from "@/lib/pages/cells";
import { DialogHeading } from "@/lib/pages/PageDialogs";
import { usePage } from "@/lib/pages/PageProvider";

import type { Point } from "./system";

/** What this app put into one slot, and who put it there. */
export function PointDialog({ record, onClose }: CustomDialogProps) {
  const { config, reading, t } = usePage();
  const tPages = useTranslations("pages");
  const { words } = reading;
  const point = record as Point;
  const dialog = config.dialogs.point!;
  const { slot } = point;
  const entries = slot?.entries ?? [];

  return (
    <Modal isOpen onClose={onClose} layout="sections">
      <DialogHeading dialog={dialog} values={{ name: point.id }} />
      <ModalBody scroll className="flex flex-col gap-5">
        {slot && (
          <FactList
            items={[
              {
                id: "status",
                label: words("point-status"),
                value: words(slot.status === "open" ? "point-open" : "point-planned"),
                missingReason: tPages("not-set"),
              },
              {
                id: "defined",
                label: words("point-defined"),
                value: <Cell kind="code" value={slot.definedIn} />,
                missingReason: tPages("not-set"),
              },
              {
                id: "entry",
                label: words("point-entry"),
                value: <Cell kind="code" value={slot.entry} />,
                missingReason: tPages("not-set"),
              },
              ...(point.replacement
                ? [
                    {
                      id: "replacement",
                      label: words("point-replacement"),
                      value: <Cell kind="code" value={point.replacement} />,
                      missingReason: tPages("not-set"),
                    },
                  ]
                : []),
            ]}
          />
        )}
        {entries.length === 0 ? (
          <p className="text-theme-sm text-foreground-muted">{words("point-empty")}</p>
        ) : (
          <ItemGroup separated aria-label={words("point-entries")}>
            {entries.map(({ key, owner }) => (
              <Item key={`${owner}/${key}`}>
                <ItemContent>
                  <ItemTitle>
                    <Cell kind="code" value={key} />
                  </ItemTitle>
                  <ItemDescription>
                    <Cell kind="code" value={owner} />
                  </ItemDescription>
                </ItemContent>
              </Item>
            ))}
          </ItemGroup>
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
