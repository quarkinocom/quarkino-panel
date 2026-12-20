import { SendIcon, Trash2Icon } from "lucide-react";
import * as React from "react";
import type { CatalogState } from "@/catalog/types";
import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { is, type CatalogRenderer } from "../cell-kit";

/**
 * Each tone asks its own question. The cell used to put a danger
 * trigger and "Delete this record?" under both, so the `default` grid showed a
 * destructive question behind a reassuring button — the one pairing `ux` says
 * a confirmation must never make.
 */
function ConfirmCell({
  state,
  variant,
  t,
}: {
  state: CatalogState;
  variant: Record<string, string>;
  t: (key: string) => string;
}) {
  const [open, setOpen] = React.useState(false);
  const danger = variant.tone === "danger";
  const action = danger ? t("delete") : t("confirm-review-action");
  return (
    <>
      <Button variant={danger ? "danger" : "outline"} size="sm" onClick={() => setOpen(true)}>
        {action}
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={danger ? t("confirm-title") : t("confirm-review-title")}
        description={danger ? t("confirm-delete-body") : t("confirm-review-body")}
        confirmLabel={action}
        cancelLabel={t("cancel")}
        onConfirm={() => {}}
        tone={danger ? "danger" : "default"}
        icon={danger ? <Trash2Icon /> : <SendIcon />}
        pending={is(state, "loading")}
      />
    </>
  );
}

export const confirmDialogCell: CatalogRenderer = ({ state, variant, t }) => (
  <ConfirmCell state={state} variant={variant} t={t} />
);
