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
import { reorderCollectionItems } from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body } from "@/lib/api/shapes";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { ReadFailure } from "@/lib/pages/blocks";
import { DialogHeading } from "@/lib/pages/PageDialogs";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import { memberName, thisCollection } from "./binding";
import { MOST, useMembers } from "./members";

type Collection = Answer<"getCollection">["collection"];

/** The members or their order are another than the ones arranged here. */
const MOVED_ON = new Set([
  "collection.version_conflict",
  "collection.arrangement_missing",
  "collection.arrangement_unknown",
]);

/**
 * The whole order, saved whole. The collection's `version` goes with it, so
 * two people arranging at once make one winner, and the loser is told.
 */
export function ReorderDialog({ record, onClose }: CustomDialogProps) {
  const opened = record as Collection;
  const { config, perform, reading, t } = usePage();
  const { words } = reading;
  const tPages = useTranslations("pages");
  const toast = useToast();
  // Read again after a refusal: the order is judged against the version sent.
  const now = useRecord(thisCollection);
  const collection = now.record ?? opened;
  const read = useMembers(collection.id);
  const [stale, setStale] = React.useState(false);
  const [order, setOrder] = React.useState<readonly string[] | null>(null);
  const [failure, setFailure] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);

  const dialog = config.dialogs.order!;
  const members = read.data;
  const byId = new Map(members?.map((member) => [member.id, member]));
  const ids = order ?? members?.map(({ id }) => id) ?? [];
  const tooMany = ids.length > MOST;
  const sortable = ids.length > 1 && !tooMany;

  const save = async () => {
    setSaving(true);
    setFailure(null);
    try {
      await perform(reorderCollectionItems, {
        params: { id: collection.id },
        body: {
          itemIds: [...ids],
          version: collection.version,
        } satisfies Body<"reorderCollectionItems">,
      });
      toast({ title: t(dialog.toast!), variant: "success" });
      onClose();
    } catch (error) {
      if (isAppError(error) && error.key && MOVED_ON.has(error.key)) setStale(true);
      else setFailure(isAppError(error) ? error.message : tPages("not-saved-body"));
    } finally {
      setSaving(false);
    }
  };

  const reload = async () => {
    await Promise.all([now.refetch(), read.refetch()]);
    setOrder(null);
    setStale(false);
  };

  const body = () => {
    if (!members) {
      return read.error ? (
        <ReadFailure error={read.error} onRetry={() => void read.refetch()} />
      ) : (
        <SkeletonText lines={5} />
      );
    }
    if (!sortable) {
      return (
        <p className="text-theme-sm text-foreground">
          {tooMany ? words("too-many", { max: MOST }) : words("nothing-to-order")}
        </p>
      );
    }
    return (
      <SortableList
        items={ids.flatMap((id) => {
          const member = byId.get(id);
          if (!member) return [];
          const name = memberName(member, reading);
          return [{ id, name, content: <span dir="auto">{name}</span> }];
        })}
        onReorder={setOrder}
        readOnly={saving}
      />
    );
  };

  return (
    <Modal isOpen onClose={onClose} layout="sections">
      <DialogHeading dialog={dialog} values={{ count: ids.length }} />
      <ModalBody scroll className="flex flex-col gap-4">
        {failure !== null && (
          <div role="alert">
            <Alert variant="danger" title={tPages("not-saved")} message={failure} />
          </div>
        )}
        {stale && (
          <div role="alert">
            <Alert
              variant="warning"
              title={words("order-changed")}
              message={words("order-changed-body")}
              action={{ label: words("reload"), onSelect: () => void reload() }}
            />
          </div>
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
          disabled={!sortable || order === null || saving || stale}
          loading={saving}
        >
          {t(dialog.confirm.label)}
        </Button>
      </ModalFooter>
    </Modal>
  );
}
