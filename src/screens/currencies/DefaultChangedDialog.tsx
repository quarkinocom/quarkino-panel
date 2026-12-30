"use client";
import { Button } from "@/components/ui/button";
import type { CustomDialogProps, Refusal } from "@/lib/pages/binding";
import { usePage } from "@/lib/pages/PageProvider";
import { RefusalDialog } from "@/lib/pages/RefusalDialog";

/** Two people chose a default at once: what the server said, and the list as it is now. */
export function DefaultChangedDialog({ record, onClose }: CustomDialogProps) {
  const { config, t, tools } = usePage();
  const dialog = config.dialogs.defaultChanged!;
  return (
    <RefusalDialog
      dialog={dialog}
      error={(record as Refusal).error}
      onClose={onClose}
      action={
        <Button
          type="button"
          onClick={() => {
            onClose();
            tools.refresh();
            tools.go("list");
          }}
        >
          {t(dialog.confirm.label)}
        </Button>
      }
    />
  );
}
