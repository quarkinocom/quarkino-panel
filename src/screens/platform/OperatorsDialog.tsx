"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { Modal, ModalBody } from "@/components/ui/modal";
import { SkeletonText } from "@/components/ui/skeleton";
import { listLabelOperators, setLabelOperators } from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body } from "@/lib/api/shapes";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { ReadFailure } from "@/lib/pages/blocks";
import { DialogHeading } from "@/lib/pages/PageDialogs";
import { PageForm } from "@/lib/pages/lazy-page-form";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import { OPERATORS } from "./operators";
import type { Label } from "./records";

/** The whole list is replaced, so the form opens on who is on it now. */
export function OperatorsDialog({ record, onClose }: CustomDialogProps) {
  const label = record as Label;
  const { config, perform, t } = usePage();
  const tPages = useTranslations("pages");
  const dialog = config.dialogs.operators!;
  const {
    record: held,
    error,
    refetch,
  } = useRecord<Answer<"listLabelOperators">>({
    operation: listLabelOperators,
    params: () => ({ id: label.id }),
  });
  return (
    <Modal isOpen onClose={onClose} layout="sections">
      <DialogHeading dialog={dialog} values={{ name: label.name }} />
      <ModalBody scroll>
        {held ? (
          <PageForm
            groups={[{ id: "dialog", fields: dialog.fields ?? [] }]}
            bindings={OPERATORS}
            initial={{ userIds: held.userIds }}
            submitLabel={t(dialog.confirm.label)}
            successMessage={t(dialog.toast!)}
            cancel={
              <Button type="button" variant="outline" onClick={onClose}>
                {tPages("cancel")}
              </Button>
            }
            onSubmit={async ({ userIds }) => {
              await perform(setLabelOperators, {
                params: { id: label.id },
                body: {
                  userIds: Array.isArray(userIds) ? userIds.map(String) : [],
                } satisfies Body<"setLabelOperators">,
              });
              onClose();
            }}
          />
        ) : error ? (
          <ReadFailure error={error} onRetry={() => void refetch()} />
        ) : (
          <SkeletonText lines={3} />
        )}
      </ModalBody>
    </Modal>
  );
}
