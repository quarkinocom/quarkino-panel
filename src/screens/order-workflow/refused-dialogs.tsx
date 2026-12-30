"use client";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import {
  getOrderWorkflow,
  saveOrderWorkflowTransition,
} from "@/lib/api/generated/quarkino-operations";
import type { CustomDialogProps, Refusal } from "@/lib/pages/binding";
import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { Note } from "@/lib/pages/PageDialogs";
import { usePage, useRecord } from "@/lib/pages/PageProvider";
import { RefusalDialog } from "@/lib/pages/RefusalDialog";
import { useTranslations } from "next-intl";

import { moveName, movesIn, stateName, type State, type Workflow } from "./workflow";

/** A state with orders in it stays. A terminal one lets none out, so it is closed from outside. */
export function RetireRefusedDialog({ record, onClose }: CustomDialogProps) {
  const { error, record: state } = record as Refusal<State>;
  const { config, offered, reading, viewHref } = usePage();
  const { record: workflow } = useRecord<Workflow>({ operation: getOrderWorkflow });
  const { words } = reading;
  const pressed =
    state.isTerminal && workflow && offered(saveOrderWorkflowTransition)
      ? movesIn(workflow).filter(({ allowAdmin, toKey }) => allowAdmin && toKey === state.key)
      : [];
  return (
    <RefusalDialog
      dialog={config.dialogs.retireRefused!}
      values={{ name: stateName(state, reading) }}
      error={error}
      onClose={onClose}
    >
      {state.isTerminal && <Note tone="info">{words("terminal-note")}</Note>}
      {pressed.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {pressed.map((move) => (
            <li key={move.key}>
              <Button asChild size="sm" variant="outline">
                <Link href={`${viewHref("transition")}?${new URLSearchParams({ key: move.key })}`}>
                  {words("point", { name: moveName(move, reading) })}
                </Link>
              </Button>
            </li>
          ))}
        </ul>
      )}
    </RefusalDialog>
  );
}

/** A change that would leave the order desk's drafts with no way on, or none out. */
export function DraftMoveDialog({ record, onClose }: CustomDialogProps) {
  const { config, reading, tools } = usePage();
  const { words } = reading;
  return (
    <RefusalDialog
      dialog={config.dialogs.draftMove!}
      error={(record as Refusal).error}
      onClose={onClose}
      action={
        <Button
          type="button"
          onClick={() => {
            onClose();
            tools.refresh();
            tools.go("graph");
          }}
        >
          {words("back")}
        </Button>
      }
    >
      <p className="text-theme-sm text-foreground-muted">{words("unchanged")}</p>
    </RefusalDialog>
  );
}

/** The two versions, and what puts the form back on the workflow as it is now. */
export interface Changed {
  read: number;
  now: number;
  again: () => void;
}

export function ChangedDialog({ record, onClose }: CustomDialogProps) {
  const { read, now, again } = record as Changed;
  const { config, t } = usePage();
  const tPages = useTranslations("pages");
  const dialog = config.dialogs.changed!;
  return (
    <ConfirmDialog
      open
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
      title={t(dialog.title)}
      description={t(dialog.body!, { read, now })}
      confirmLabel={t(dialog.confirm.label)}
      cancelLabel={tPages("cancel")}
      onConfirm={() => again()}
    />
  );
}
