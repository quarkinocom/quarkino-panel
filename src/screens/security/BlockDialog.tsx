"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { useToast } from "@/components/ui/toast";
import { isAppError } from "@/lib/api/app-error";
import { createIpBlock } from "@/lib/api/generated/quarkino-operations";
import type { Body } from "@/lib/api/shapes";
import type { FormValues } from "@/lib/forms/types";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { Note } from "@/lib/pages/PageDialogs";
import { usePage } from "@/lib/pages/PageProvider";

import { DialogForm, takenOver } from "../orders/DialogForm";
import { sizeOf } from "./address";
import { blockBody, blockFields, freshBlock, reachOf, targetIn } from "./block-fields";
import type { Attempt, Block } from "./security";

interface Asked {
  body: Body<"createIpBlock">;
  target: string;
  values: FormValues;
  message: string;
  reasons: readonly unknown[];
}

/** Why the server asks a second time, in the words for each reason it sends. */
function Reasons({ asked: { reasons, target } }: { asked: Asked }) {
  const { words } = usePage().reading;
  const count = sizeOf(target);
  const lines = reasons.flatMap((reason): [title: string, body: string][] => {
    if (reason === "own_address") return [[words("again-own"), words("again-own-body")]];
    if (reason === "very_wide") {
      const body = count === null ? words("again-wide-body") : words("again-wide-count", { count });
      return [[words("again-wide"), body]];
    }
    return [];
  });
  if (lines.length === 0) return null;
  return (
    <ul
      aria-label={words("ask-again")}
      className="text-theme-sm text-foreground flex list-disc flex-col gap-2 ps-5"
    >
      {lines.map(([title, body]) => (
        <li key={title}>
          <span className="block font-medium">{title}</span>
          <span className="text-foreground-muted">{body}</span>
        </li>
      ))}
    </ul>
  );
}

/**
 * Blocking an address or a range. Opened from an attempt or from an earlier
 * block, it starts from what that was about. The server asks again about a block
 * that would hold the operator's own address, or a very wide range, and the same
 * request is then sent with the answer.
 */
export function BlockDialog({ record, onClose }: CustomDialogProps) {
  const about = record as Partial<Attempt & Block> | undefined;
  const { perform, reading, t } = usePage();
  const tPages = useTranslations("pages");
  const toast = useToast();
  const [typed, setTyped] = React.useState<FormValues>();
  const [asked, setAsked] = React.useState<Asked>();

  if (asked) {
    const back = () => {
      setTyped(asked.values);
      setAsked(undefined);
    };
    return (
      <ConfirmDialog
        open
        onOpenChange={(open) => {
          if (!open) back();
        }}
        tone="danger"
        title={t("dialogs.blockWide.title", { name: asked.target })}
        description={asked.message}
        confirmLabel={t("dialogs.blockWide.confirm.label")}
        cancelLabel={tPages("cancel")}
        onConfirm={async () => {
          await perform(createIpBlock, { body: { ...asked.body, confirm: true } });
          toast({ title: t("dialogs.block.toast"), variant: "success" });
          onClose();
          return takenOver();
        }}
      >
        <Reasons asked={asked} />
        <Note tone="warning">{t("dialogs.blockWide.callout.body")}</Note>
      </ConfirmDialog>
    );
  }
  return (
    <DialogForm
      id="block"
      bindings={blockFields}
      initial={typed ?? freshBlock(about?.ipAddress ?? about?.cidr ?? "")}
      says={(values) => {
        const reach = reachOf(values, reading);
        return reach && <p className="text-theme-sm text-foreground-muted">{reach}</p>;
      }}
      onClose={onClose}
      onSubmit={async (values) => {
        const body = blockBody(values);
        try {
          await perform(createIpBlock, { body });
        } catch (error) {
          if (!isAppError(error) || error.key !== "ip_block.must_confirm") throw error;
          const reasons = error.details?.reasons;
          setAsked({
            body,
            values,
            target: targetIn(values),
            message: error.message,
            reasons: Array.isArray(reasons) ? reasons : [],
          });
          return takenOver();
        }
        onClose();
      }}
    />
  );
}
