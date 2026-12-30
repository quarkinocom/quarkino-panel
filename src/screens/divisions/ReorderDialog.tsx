"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Modal, ModalBody, ModalFooter } from "@/components/ui/modal";
import { SkeletonText } from "@/components/ui/skeleton";
import { SortableList } from "@/components/ui/sortable-list";
import { useToast } from "@/components/ui/toast";
import { isAppError } from "@/lib/api/app-error";
import { reorderDivisions } from "@/lib/api/generated/quarkino-operations";
import type { Body } from "@/lib/api/shapes";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { ReadFailure } from "@/lib/pages/blocks";
import { DialogHeading } from "@/lib/pages/PageDialogs";
import { usePage } from "@/lib/pages/PageProvider";

import { MOST, placeName, useChildren, type Place } from "./places";

/** The order of what is inside one place, or of the top level where none is given. */
export function ReorderDialog({ record, onClose }: CustomDialogProps) {
  const { config, perform, reading, t } = usePage();
  const { words } = reading;
  const tPages = useTranslations("pages");
  const toast = useToast();
  const parentId = (record as Place | undefined)?.id ?? null;
  const [read] = useChildren([parentId]);
  const [order, setOrder] = React.useState<readonly string[] | null>(null);
  const [failure, setFailure] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);

  const dialog = config.dialogs.reorder!;
  const places = read?.data;
  const byId = new Map(places?.map((place) => [place.id, place]));
  // The server takes this many, and leaves the rest in their own order after them.
  const ids = order ?? places?.slice(0, MOST).map(({ id }) => id) ?? [];
  const more = places !== undefined && places.length > MOST;
  const sortable = ids.length > 1;

  const save = async () => {
    setSaving(true);
    setFailure(null);
    try {
      await perform(reorderDivisions, {
        body: { parentId, orderedIds: [...ids] } satisfies Body<"reorderDivisions">,
      });
      toast({ title: t(dialog.toast!), variant: "success" });
      onClose();
    } catch (error) {
      setFailure(isAppError(error) ? error.message : tPages("not-saved-body"));
    } finally {
      setSaving(false);
    }
  };

  const body = () => {
    if (!places) {
      return read?.error ? (
        <ReadFailure error={read.error} onRetry={() => void read.refetch()} />
      ) : (
        <SkeletonText lines={5} />
      );
    }
    if (!sortable) {
      return <p className="text-theme-sm text-foreground">{words("nothing-to-order")}</p>;
    }
    return (
      <SortableList
        items={ids.flatMap((id) => {
          const place = byId.get(id);
          return place
            ? [
                {
                  id,
                  name: placeName(place, words),
                  content: <span dir="auto">{placeName(place, words)}</span>,
                },
              ]
            : [];
        })}
        onReorder={setOrder}
        readOnly={saving}
      />
    );
  };

  return (
    <Modal isOpen onClose={onClose} layout="sections">
      <DialogHeading dialog={dialog} />
      <ModalBody scroll className="flex flex-col gap-4">
        {failure !== null && (
          <div role="alert">
            <Alert variant="danger" title={tPages("not-saved")} message={failure} />
          </div>
        )}
        {more && (
          <p className="text-theme-sm text-foreground-muted">
            {words("first-of-many", { max: MOST })}
          </p>
        )}
        {body()}
      </ModalBody>
      <ModalFooter>
        <Button type="button" variant="outline" onClick={onClose} disabled={saving}>
          {tPages("cancel")}
        </Button>
        <Button
          type="button"
          onClick={() => void save()}
          disabled={!sortable || order === null || saving}
          loading={saving}
        >
          {t(dialog.confirm.label)}
        </Button>
      </ModalFooter>
    </Modal>
  );
}
