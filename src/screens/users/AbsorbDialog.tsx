"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { useToast } from "@/components/ui/toast";
import { absorbUser } from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body } from "@/lib/api/shapes";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { Note } from "@/lib/pages/PageDialogs";
import { usePage } from "@/lib/pages/PageProvider";

import { DialogForm, takenOver } from "../orders/DialogForm";
import { absorbFields } from "./absorb-fields";
import { movedOf } from "./moved";
import type { User } from "./users";

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");

/**
 * Merging another account into this one, which cannot be undone. The server is
 * asked first what would move, and says there whatever it would refuse; the
 * same request is then sent for good.
 */
export function AbsorbDialog({ record, onClose }: CustomDialogProps) {
  const { id } = record as User;
  const { perform, reading, t } = usePage();
  const { words } = reading;
  const tPages = useTranslations("pages");
  const toast = useToast();
  const [tried, setTried] = React.useState<{
    body: Body<"absorbUser">;
    would: Answer<"absorbUser">;
  }>();
  if (!tried) {
    return (
      <DialogForm
        id="absorbPick"
        bindings={absorbFields}
        about={record}
        onClose={onClose}
        onSubmit={async (values) => {
          const body = { fromUserId: text(values.fromUserId), reason: text(values.reason) };
          const would = (await perform(absorbUser, {
            params: { id },
            body: { ...body, dryRun: true } satisfies Body<"absorbUser">,
          })) as Answer<"absorbUser">;
          setTried({ body, would });
          return takenOver();
        }}
      />
    );
  }
  const moved = movedOf(tried.would);
  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      tone="danger"
      title={t("dialogs.absorb.title", { name: words("other-account") })}
      description={words(moved.length === 0 ? "nothing-moves" : "would-move")}
      confirmLabel={t("dialogs.absorb.confirm.label")}
      cancelLabel={tPages("cancel")}
      onConfirm={async () => {
        await perform(absorbUser, { params: { id }, body: tried.body });
        toast({ title: t("dialogs.absorb.toast"), variant: "success" });
      }}
    >
      {moved.length > 0 && (
        <ul className="text-theme-sm text-foreground flex list-disc flex-col gap-1 ps-5">
          {moved.map(({ kind, count }) => (
            <li key={kind}>{words(`moved.${kind}`, { count })}</li>
          ))}
        </ul>
      )}
      <Note tone="danger">
        <strong className="block font-medium">{words("merge-lost")}</strong>
        {t("dialogs.absorb.callout.body")}
      </Note>
    </ConfirmDialog>
  );
}
