"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { useToast } from "@/components/ui/toast";
import { deleteTaxonomyTerm } from "@/lib/api/generated/quarkino-operations";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { usePage } from "@/lib/pages/PageProvider";

import { below, type Term } from "./taxonomies";

/** The branch below a term goes with it, so it asks for the term's own address. */
export function DeleteTermDialog({ record, onClose }: CustomDialogProps) {
  const term = record as Term;
  const { params, perform, reading, t } = usePage();
  const tPages = useTranslations("pages");
  const toast = useToast();
  const inside = below(term);
  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      tone="danger"
      title={t("dialogs.deleteTerm.title", { name: term.name })}
      description={
        <>
          {t("dialogs.deleteTerm.body")}
          <span className="text-foreground mt-3 block">
            {reading.words("branch-size", { count: inside })}
          </span>
        </>
      }
      confirmLabel={t("dialogs.deleteTerm.confirm.label")}
      cancelLabel={tPages("cancel")}
      typed={term.slug}
      onConfirm={async () => {
        await perform(deleteTaxonomyTerm, { params: { id: params.id ?? "", termId: term.id } });
        toast({ title: t("dialogs.deleteTerm.toast"), variant: "success" });
      }}
    />
  );
}
