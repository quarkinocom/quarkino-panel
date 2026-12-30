"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { SkeletonText } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { deleteFormField, listFormFieldForms } from "@/lib/api/generated/quarkino-operations";
import { isAppError } from "@/lib/api/app-error";
import type { CustomDialogProps, Refusal } from "@/lib/pages/binding";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import { UsageRows, usageOf } from "./field-forms";

/**
 * The question goes for good, so it asks for its own key. It says first which
 * forms still carry it: the server refuses the delete while any form does, so
 * with one named here the delete is not offered at all.
 */
export function DeleteFieldDialog({ record, onClose }: CustomDialogProps) {
  const field = record as { id: string; key: string; label: string };
  const { params, perform, t, tools, offered, reading } = usePage();
  const { words } = reading;
  const tPages = useTranslations("pages");
  const toast = useToast();
  const usage = useRecord(offered(listFormFieldForms) ? usageOf(field.id) : undefined);
  const held = usage.record ? usage.record.total > 0 : false;

  const where = (() => {
    // Not this operator's to read: the server still says no if a form holds it.
    if (!offered(listFormFieldForms) || usage.error?.status === 403) return null;
    if (usage.error) return <p className="text-theme-sm">{words("used-in-unread")}</p>;
    if (!usage.record) return <SkeletonText lines={2} aria-busy />;
    const { total } = usage.record;
    if (total === 0) return <p className="text-theme-sm">{words("used-in-none")}</p>;
    return (
      <div className="text-theme-sm text-foreground">
        <p>{words("used-in", { total })}</p>
        <UsageRows usage={usage.record} />
        <p className="mt-3">{words("used-in-first")}</p>
      </div>
    );
  })();

  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      tone="danger"
      title={t("dialogs.deleteField.title", { name: field.label })}
      description={
        <>
          {t("dialogs.deleteField.body")}
          <span className="text-foreground mt-3 block">
            {t("dialogs.deleteField.callout.body")}
          </span>
        </>
      }
      confirmLabel={t("dialogs.deleteField.confirm.label")}
      cancelLabel={tPages("cancel")}
      typed={held ? undefined : field.key}
      disabled={held}
      onConfirm={async () => {
        try {
          await perform(deleteFormField, { params: { id: field.id } });
        } catch (error) {
          // None of these forms holds it and core still says one does: another organisation's.
          if (!isAppError(error) || error.key !== "form.field_in_use" || usage.record?.total !== 0)
            throw error;
          tools.open(
            "fieldElsewhere",
            { error, record: field } satisfies Refusal<typeof field>,
            field.label,
          );
          return;
        }
        toast({ title: t("dialogs.deleteField.toast"), variant: "success" });
        // From the question's own page, which is gone with it, back to the bank.
        if (params.id) tools.go("fields");
      }}
    >
      {/* Beside the decision rather than in its description, which is one paragraph. */}
      {where}
    </ConfirmDialog>
  );
}
