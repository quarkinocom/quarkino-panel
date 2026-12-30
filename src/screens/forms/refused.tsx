"use client";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { isAppError } from "@/lib/api/app-error";
import { updateForm, updateFormField } from "@/lib/api/generated/quarkino-operations";
import type { Operation } from "@/lib/api/operations";
import type { Body } from "@/lib/api/shapes";
import type { CustomDialogProps, Refusal } from "@/lib/pages/binding";
import { Note } from "@/lib/pages/PageDialogs";
import { usePage } from "@/lib/pages/PageProvider";
import { RefusalDialog } from "@/lib/pages/RefusalDialog";

/** Why a delete was refused, and the lesser act that does what was meant by it. */
function Instead({
  id,
  name,
  refusal,
  operation,
  body,
  onClose,
}: {
  id: "hasLeads" | "fieldElsewhere";
  name: string;
  refusal: Refusal<{ id: string }>;
  operation: Operation;
  body: unknown;
  onClose: () => void;
}) {
  const { config, offered, perform, t } = usePage();
  const toast = useToast();
  const [busy, setBusy] = React.useState(false);
  const [failure, setFailure] = React.useState<string | null>(null);

  const act = async () => {
    setBusy(true);
    try {
      await perform(operation, { params: { id: refusal.record.id }, body });
      toast({ title: t(`dialogs.${id}.toast`), variant: "success" });
      onClose();
    } catch (error) {
      if (!isAppError(error)) throw error;
      setFailure(error.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <RefusalDialog
      dialog={config.dialogs[id]!}
      values={{ name }}
      error={refusal.error}
      onClose={onClose}
      action={
        offered(operation) && (
          <Button type="button" loading={busy} onClick={() => void act()}>
            {t(`dialogs.${id}.confirm.label`)}
          </Button>
        )
      }
    >
      <p className="text-theme-sm text-foreground">{t(`dialogs.${id}.body`, { name })}</p>
      {failure && (
        <div role="alert">
          <Note tone="danger">{failure}</Note>
        </div>
      )}
    </RefusalDialog>
  );
}

/** A form with leads stays, and can be switched off. */
export function HasLeads({ record, onClose }: CustomDialogProps) {
  const refusal = record as Refusal<{ id: string; title: string }>;
  return (
    <Instead
      id="hasLeads"
      name={refusal.record.title}
      refusal={refusal}
      operation={updateForm}
      body={{ status: "DISABLED" } satisfies Body<"updateForm">}
      onClose={onClose}
    />
  );
}

/** A question no form of this organisation holds, and one of another does: it is retired. */
export function FieldElsewhere({ record, onClose }: CustomDialogProps) {
  const refusal = record as Refusal<{ id: string; label: string }>;
  return (
    <Instead
      id="fieldElsewhere"
      name={refusal.record.label}
      refusal={refusal}
      operation={updateFormField}
      body={{ isActive: false } satisfies Body<"updateFormField">}
      onClose={onClose}
    />
  );
}
