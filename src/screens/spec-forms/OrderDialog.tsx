"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Modal, ModalBody, ModalFooter, ModalHeader } from "@/components/ui/modal";
import { SortableList } from "@/components/ui/sortable-list";
import { useToast } from "@/components/ui/toast";
import { isAppError } from "@/lib/api/app-error";
import type { Operation } from "@/lib/api/operations";
import type { Body } from "@/lib/api/shapes";
import type { PageParams } from "@/lib/pages/binding";
import { usePage } from "@/lib/pages/PageProvider";

/** A whole order at once, of the groups or of one group's keys: both are sent the same way. */
export function OrderDialog({
  title,
  items,
  operation,
  params,
  onClose,
}: {
  title: string;
  items: readonly { id: string; name: string }[];
  operation: Operation;
  params?: PageParams;
  onClose: () => void;
}) {
  const { perform, reading } = usePage();
  const { words } = reading;
  const tPages = useTranslations("pages");
  const toast = useToast();
  const [order, setOrder] = React.useState<readonly string[] | null>(null);
  const [failure, setFailure] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);

  const byId = new Map(items.map((item) => [item.id, item]));
  const ids = order ?? items.map(({ id }) => id);

  const save = async () => {
    setSaving(true);
    setFailure(null);
    try {
      await perform(operation, {
        params,
        body: { orderedIds: [...ids] } satisfies Body<"reorderSpecFormGroups"> &
          Body<"reorderSpecFormKeys">,
      });
      toast({ title: words("order-saved"), variant: "success" });
      onClose();
    } catch (error) {
      setFailure(isAppError(error) ? error.message : tPages("not-saved-body"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal isOpen onClose={onClose} layout="sections">
      <ModalHeader title={title} description={words("order-body")} />
      <ModalBody scroll className="flex flex-col gap-4">
        {failure !== null && (
          <div role="alert">
            <Alert variant="danger" title={tPages("not-saved")} message={failure} />
          </div>
        )}
        <SortableList
          items={ids.flatMap((id) => {
            const item = byId.get(id);
            return item ? [{ ...item, content: <span dir="auto">{item.name}</span> }] : [];
          })}
          onReorder={setOrder}
          readOnly={saving}
        />
      </ModalBody>
      <ModalFooter>
        <Button type="button" variant="outline" onClick={onClose} disabled={saving}>
          {tPages("cancel")}
        </Button>
        <Button
          type="button"
          onClick={() => void save()}
          disabled={order === null || saving}
          loading={saving}
        >
          {words("order-save")}
        </Button>
      </ModalFooter>
    </Modal>
  );
}
