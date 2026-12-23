"use client";

import { useTranslations } from "next-intl";
import * as React from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { DIALOG_ACTIONS_CLASS } from "@/components/ui/dialog-parts";
import { usePublishedHeight } from "@/hooks/usePublishedHeight";
import { cn } from "@/lib/cn";

export interface SaveBarProps extends Omit<React.ComponentPropsWithoutRef<"div">, "children"> {
  /** The one main action, already translated. It submits the form around it. */
  submitLabel: string;
  /** The form to submit, for a bar drawn outside its `<form>`. */
  form?: string;
  onCancel?: () => void;
  /** Defaults to the panel's own word. */
  cancelLabel?: string;
  /** The save is in flight. Both buttons wait for it. */
  saving?: boolean;
  /** Nothing to save, or nothing this operator may save. */
  disabled?: boolean;
  /** Something has changed since the last save, and the bar says so. */
  dirty?: boolean;
  /** Beside the actions: how many fields are wrong, when it was last saved. */
  status?: React.ReactNode;
  /**
   * Somebody else saved this first, so the server refused. The bar says so and
   * offers their version; saving again without reading it would undo it.
   */
  conflict?: { onReload: () => void };
}

/**
 * The foot of a form page: Cancel and one main action, always in view.
 *
 * It sticks above whatever the shell pins to the bottom, and publishes its own
 * height so a focused field is never left under it. Anything else the page can
 * do belongs in its overflow menu, and a form inside a dialog uses the
 * dialog's footer instead.
 */
export function SaveBar({
  submitLabel,
  form,
  onCancel,
  cancelLabel,
  saving = false,
  disabled = false,
  dirty = false,
  status,
  conflict,
  className,
  ...props
}: SaveBarProps) {
  const t = useTranslations("ui.save-bar");
  const publishHeight = usePublishedHeight("--save-bar-height");

  return (
    <div
      ref={publishHeight}
      {...props}
      className={cn(
        // A strip across a phone, its two buttons sharing the width; from `md` an
        // inset card that floats over the end of the form, as the design draws it.
        "save-bar border-border bg-surface z-raised md:rounded-surface md:shadow-theme-lg -mx-4 flex flex-col gap-3 border-t px-4 py-3 md:mx-0 md:mb-4 md:border md:px-5 print:hidden",
        className,
      )}
    >
      {conflict && (
        <Alert
          variant="warning"
          title={t("conflict-title")}
          message={t("conflict-body")}
          action={{ label: t("conflict-reload"), onSelect: conflict.onReload }}
        />
      )}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div role="status" className="text-theme-sm text-foreground-muted min-w-0 empty:hidden">
          {status ??
            (dirty && !saving ? (
              <span className="inline-flex items-center gap-2">
                {/* The dot is the marker the eye finds; the words are what is read. */}
                <span aria-hidden="true" className="bg-warning size-2 shrink-0 rounded-full" />
                {t("unsaved")}
              </span>
            ) : null)}
        </div>
        <div className={cn(DIALOG_ACTIONS_CLASS, "flex md:ms-auto")}>
          {onCancel && (
            <Button type="button" variant="outline" disabled={saving} onClick={onCancel}>
              {cancelLabel ?? t("cancel")}
            </Button>
          )}
          <Button type="submit" form={form} loading={saving} disabled={disabled}>
            {submitLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}
