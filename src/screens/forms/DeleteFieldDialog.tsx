"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { SkeletonText } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { deleteFormField, listFormFieldForms } from "@/lib/api/generated/quarkino-operations";
import type { Answer } from "@/lib/api/shapes";
import type { CustomDialogProps, RecordSource } from "@/lib/pages/binding";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

type Usage = Answer<"listFormFieldForms">;

/** The forms of this organisation that carry the question, read as the dialog opens. */
const usageOf = (id: string): RecordSource<Usage> => ({
  operation: listFormFieldForms,
  params: () => ({ id }),
});

const STATUS_WORD: Record<string, string> = {
  PUBLISHED: "published",
  DISABLED: "disabled",
  DRAFT: "draft",
};

/**
 * The question goes for good, so it asks for its own key. It says first which
 * forms still carry it: the server refuses the delete while any form does, so
 * with one named here the delete is not offered at all.
 */
export function DeleteFieldDialog({ record, onClose }: CustomDialogProps) {
  const field = record as { id: string; key: string; label: string };
  const { perform, t, offered, reading } = usePage();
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
    const { forms, total } = usage.record;
    if (total === 0) return <p className="text-theme-sm">{words("used-in-none")}</p>;
    return (
      <div className="text-theme-sm text-foreground">
        <p>{words("used-in", { total })}</p>
        <ul className="mt-1.5 space-y-1">
          {forms.map((form) => (
            <li key={form.id} className="flex flex-wrap items-baseline gap-x-2">
              <span className="font-medium">{form.title}</span>
              <span className="text-theme-xs text-foreground-subtle">
                {STATUS_WORD[form.status] ? words(STATUS_WORD[form.status]!) : form.status}
                {form.required && ` · ${words("required-here")}`}
              </span>
            </li>
          ))}
        </ul>
        {total > forms.length && (
          <p className="text-foreground-subtle mt-1.5">
            {words("used-in-more", { count: total - forms.length })}
          </p>
        )}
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
        await perform(deleteFormField, { params: { id: field.id } });
        toast({ title: t("dialogs.deleteField.toast"), variant: "success" });
      }}
    >
      {/* Beside the decision rather than in its description, which is one paragraph. */}
      {where}
    </ConfirmDialog>
  );
}
