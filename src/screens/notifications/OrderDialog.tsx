"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Modal, ModalBody, ModalFooter } from "@/components/ui/modal";
import { SortableList } from "@/components/ui/sortable-list";
import { useToast } from "@/components/ui/toast";
import { isAppError } from "@/lib/api/app-error";
import { setNotificationRouteOrder } from "@/lib/api/generated/quarkino-operations";
import type { Body } from "@/lib/api/shapes";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { DialogHeading } from "@/lib/pages/PageDialogs";
import { usePage } from "@/lib/pages/PageProvider";

import { routeName, type Route } from "./notifications";

/** The steps of one route in a new order, sent whole. */
export function OrderDialog({ record, onClose }: CustomDialogProps) {
  const route = record as Route;
  const { config, perform, reading, t } = usePage();
  const tPages = useTranslations("pages");
  const toast = useToast();
  const dialog = config.dialogs.order!;
  const [order, setOrder] = React.useState<readonly string[] | null>(null);
  const [failure, setFailure] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);

  const names = new Map(
    route.steps.flatMap(({ stepId, channelName }) =>
      stepId === undefined ? [] : [[stepId, channelName] as const],
    ),
  );
  const ids = order ?? [...names.keys()];

  const save = async () => {
    setSaving(true);
    setFailure(null);
    try {
      await perform(setNotificationRouteOrder, {
        params: { channelKind: route.kind },
        body: {
          audience: route.audience,
          stepIds: [...ids],
        } satisfies Body<"setNotificationRouteOrder">,
      });
      toast({ title: t(dialog.toast!), variant: "success" });
      onClose();
    } catch (error) {
      setFailure(isAppError(error) ? error.message : tPages("not-saved-body"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal isOpen onClose={onClose} layout="sections">
      <DialogHeading dialog={dialog} values={{ name: routeName(route, reading) }} />
      <ModalBody scroll className="flex flex-col gap-4">
        {failure !== null && (
          <div role="alert">
            <Alert variant="danger" title={tPages("not-saved")} message={failure} />
          </div>
        )}
        <SortableList
          items={ids.map((id) => {
            const name = names.get(id) ?? id;
            return { id, name, content: <span dir="auto">{name}</span> };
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
          {t(dialog.confirm.label)}
        </Button>
      </ModalFooter>
    </Modal>
  );
}
