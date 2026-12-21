"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { useToast } from "@/components/ui/toast";
import {
  abandonOrderDraft,
  detachOrderDraftCoupon,
  removeOrderDraftAdjustment,
  removeOrderDraftLine,
  setOrderDraftPriceLock,
} from "@/lib/api/generated/quarkino-operations";
import type { Operation } from "@/lib/api/operations";
import type { Body } from "@/lib/api/shapes";
import type { CustomDialogProps, RequestParts } from "@/lib/pages/binding";
import { usePage } from "@/lib/pages/PageProvider";

import { useDraftWrite, type DraftLine } from "./draft";
import type { Order } from "./orders";

/** One question about a draft, asked of the version it was opened on. */
function DraftConfirm({
  draft,
  operation,
  request,
  toast: done,
  onDone,
  onClose,
  ...words
}: Pick<
  React.ComponentProps<typeof ConfirmDialog>,
  "tone" | "title" | "description" | "confirmLabel" | "reason"
> & {
  draft: Order;
  operation: Operation;
  request?: (reason: string) => Omit<RequestParts, "ifMatch">;
  toast: string;
  onDone?: () => void;
  onClose: () => void;
}) {
  const write = useDraftWrite(draft);
  const tPages = useTranslations("pages");
  const toast = useToast();
  return (
    <ConfirmDialog
      {...words}
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      cancelLabel={tPages("cancel")}
      onConfirm={async (reason = "") => {
        await write(operation, request?.(reason.trim()));
        toast({ title: done, variant: "success" });
        onDone?.();
      }}
    />
  );
}

export function AbandonDialog({ record, onClose }: CustomDialogProps) {
  const { reading, t, tools } = usePage();
  return (
    <DraftConfirm
      draft={record as Order}
      operation={abandonOrderDraft}
      tone="danger"
      title={t("dialogs.abandon.title")}
      description={t("dialogs.abandon.body")}
      reason={{ label: reading.words("abandon-reason") }}
      confirmLabel={t("dialogs.abandon.confirm.label")}
      request={(reason) => ({
        body: { reason: reason || null } satisfies Body<"abandonOrderDraft">,
      })}
      toast={t("dialogs.abandon.toast")}
      onDone={() => tools.go("list")}
      onClose={onClose}
    />
  );
}

export function PriceLockDialog({ record, onClose }: CustomDialogProps) {
  const draft = record as Order;
  const { reading, t } = usePage();
  const way = draft.priceLocked ? "unlock" : "lock";
  return (
    <DraftConfirm
      draft={draft}
      operation={setOrderDraftPriceLock}
      title={reading.words(`${way}-title`)}
      description={reading.words(`${way}-body`)}
      confirmLabel={reading.words(way)}
      request={() => ({
        body: { priceLocked: !draft.priceLocked } satisfies Body<"setOrderDraftPriceLock">,
      })}
      toast={t("dialogs.priceLock.toast")}
      onClose={onClose}
    />
  );
}

export function RemoveAdjustmentDialog({ record, onClose }: CustomDialogProps) {
  const { t } = usePage();
  return (
    <DraftConfirm
      draft={record as Order}
      operation={removeOrderDraftAdjustment}
      tone="danger"
      title={t("dialogs.removeAdjustment.title")}
      description={t("dialogs.removeAdjustment.body")}
      confirmLabel={t("dialogs.removeAdjustment.confirm.label")}
      toast={t("dialogs.removeAdjustment.toast")}
      onClose={onClose}
    />
  );
}

export function RemoveLineDialog({ line, onClose }: { line: DraftLine; onClose: () => void }) {
  const { words } = usePage().reading;
  return (
    <DraftConfirm
      draft={line.draft}
      operation={removeOrderDraftLine}
      tone="danger"
      title={words("remove-line-title", { name: line.title })}
      description={words("remove-line-body")}
      confirmLabel={words("remove")}
      request={() => ({ params: { lineId: line.id } })}
      toast={words("line-removed")}
      onClose={onClose}
    />
  );
}

export function RemoveCodeDialog({
  draft,
  code,
  onClose,
}: {
  draft: Order;
  code: string;
  onClose: () => void;
}) {
  const { words } = usePage().reading;
  return (
    <DraftConfirm
      draft={draft}
      operation={detachOrderDraftCoupon}
      tone="danger"
      title={words("remove-code-title", { code })}
      description={words("remove-code-body")}
      confirmLabel={words("remove")}
      request={() => ({ params: { code } })}
      toast={words("code-removed")}
      onClose={onClose}
    />
  );
}
