"use client";

import * as AlertDialogPrimitive from "@radix-ui/react-alert-dialog";
import { useTranslations } from "next-intl";
import * as React from "react";

import { usePortalContainer } from "@/components/ui/portal-container";
import { Button } from "@/components/ui/button";
import { ModalMedallion } from "@/components/ui/modal";

export interface ConfirmDialogProps {
  /**
   * Which of `Button`'s variants the action wears. The action is `Button`
   * itself now — the panel's focus ring, its busy state and its
   * coarse-pointer floor — where it used to be a class string of its own.
   */
  tone?: "default" | "danger";
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** What the action is called. Use the verb the button uses. */
  title: string;
  /**
   * What will be affected. `ux` requires this to name the subject and state the
   * count — "Delete 47 records" rather than "Are you sure?" — so it is a
   * required prop, not an optional description.
   */
  description: React.ReactNode;
  confirmLabel: string;
  cancelLabel: string;
  /**
   * The action. **It may return a promise**, and then the dialog waits
   * for it: the button shows `Button loading`, Escape and Cancel are refused
   * while it runs, and the dialog closes when it resolves and **stays open
   * with the error inside it** when it rejects — not in a toast behind it,
   * where the operator who is looking at the dialog would not see it. A
   * rejection that carries a `message` (an `AppError` does) shows that; any
   * other shows the dialog's own sentence.
   *
   * A plain function closes the dialog as it always did.
   */
  onConfirm: (reason?: string) => void | Promise<unknown>;
  /**
   * Require an attributable reason before the action can run.
   *
   * Both products keep audit trails, and `ux` states that consequential manual
   * interventions carry a reason. When true the confirm button stays disabled
   * until one is given — the reason is part of the form, not an afterthought.
   */
  reason?: { label: string; placeholder?: string; required?: boolean };
  /** Busy, from the caller's side, for a caller that runs the wait itself. */
  pending?: boolean;
  /**
   * A glyph above the title, in a `ModalMedallion` this component builds.
   *
   * The medallion is `Modal`'s and is imported rather than re-drawn: a
   * confirmation whose glyph sat in a different-shaped tile from every other
   * dialog's would be the `menu-parts.tsx` failure again — a surface that
   * looks different depending on which component assembled it. Its tone comes
   * from `tone`, so a destructive confirmation cannot end up with a reassuring
   * glyph by anybody forgetting to pass one.
   *
   * Optional. The title already says what the action is, and `ux` is right
   * that a warning triangle on every confirmation is a warning nobody reads.
   */
  icon?: React.ReactNode;
  /**
   * Where focus goes when the dialog closes, when the answer is not *back
   * where it came from*.
   *
   * Radix restores focus to whatever was focused when the dialog opened, which
   * is right for a button that is still on screen and **wrong for a control
   * that has since unmounted** — a menu item, most of all, because a menu
   * closes on select. Focus then falls to `<body>` and a keyboard operator is
   * back at the top of the page after confirming one row's delete.
   *
   * Radix fires this exactly when it is about to restore, so `preventDefault()`
   * plus a `focus()` of your own is the whole fix. `RecordActions` is the first
   * caller and passes its own trigger.
   */
  onCloseAutoFocus?: (event: Event) => void;
}

/**
 * A confirmation for an action that cannot simply be undone.
 *
 * Built on Radix AlertDialog, which differs from Dialog in ways that matter
 * here: `role="alertdialog"`, its description is announced with the title, and
 * it does not close on an outside click — so a stray click cannot dismiss a
 * decision the operator was in the middle of making.
 *
 * Reach for an undo toast instead wherever the action is reversible. `ux` is
 * explicit that a dialog on a reversible action trains people to click through
 * every dialog, including the one that matters.
 */
export function ConfirmDialog(props: ConfirmDialogProps) {
  // Remounting the body when it opens resets the reason field without an
  // effect writing state back.
  return <ConfirmDialogBody key={props.open ? "open" : "closed"} {...props} />;
}

function ConfirmDialogBody({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  cancelLabel,
  onConfirm,
  reason,
  tone,
  icon,
  onCloseAutoFocus,
  pending = false,
}: ConfirmDialogProps) {
  const container = usePortalContainer();
  const t = useTranslations("confirm-dialog");
  // Keyed on `open` rather than cleared by an effect: remounting resets the
  // field for free, and `senior-frontend` forbids syncing state from an effect.
  const [reasonText, setReasonText] = React.useState("");
  const reasonMissing = !!reason?.required && reasonText.trim() === "";
  const [waiting, setWaiting] = React.useState(false);
  const [failure, setFailure] = React.useState<string | null>(null);
  const busy = pending || waiting;
  const content = React.useRef<HTMLDivElement>(null);
  const action = React.useRef<HTMLButtonElement>(null);

  const confirm = () => {
    setFailure(null);
    const result = onConfirm(reason ? reasonText : undefined);
    if (!result || typeof (result as Promise<unknown>).then !== "function") {
      onOpenChange(false);
      return;
    }
    setWaiting(true);
    // The busy button is disabled, and a focused control that becomes
    // disabled drops focus to the page — behind the dialog, where a keyboard
    // can do nothing. The dialog itself takes it for the wait.
    content.current?.focus();
    (result as Promise<unknown>).then(
      () => {
        setWaiting(false);
        onOpenChange(false);
      },
      (error: unknown) => {
        setWaiting(false);
        setFailure(
          typeof error === "object" &&
            error !== null &&
            "message" in error &&
            typeof (error as { message: unknown }).message === "string" &&
            (error as { message: string }).message
            ? (error as { message: string }).message
            : t("failed"),
        );
        // Back to the action, so trying again is one key away.
        requestAnimationFrame(() => action.current?.focus());
      },
    );
  };

  return (
    <AlertDialogPrimitive.Root
      open={open}
      // Refused while the action runs: closing now would hide a result the
      // operator is waiting for, and the action would finish out of sight.
      onOpenChange={(next) => !busy && onOpenChange(next)}
    >
      <AlertDialogPrimitive.Portal container={container}>
        <AlertDialogPrimitive.Overlay className="z-modal bg-overlay backdrop-blur-scrim data-[state=open]:animate-dialog-fade-in data-[state=closed]:animate-dialog-fade-out fixed inset-0" />
        {/*
          Centred and *not* scrollable, for the reason `modal.tsx` records at
          length: the scrollable overflow region of a flex container excludes
          what overflows past its start edge, so a centred dialog taller than
          the viewport puts its own top permanently out of reach. This one is
          short by construction, but "short by construction" stops being true
          the first time a `description` is a paragraph or a `reason` field is
          asked for on a small screen.
        */}
        {/*
          `data-state` by hand, and load-bearing rather than decorative:
          `AlertDialogPortal` wraps each of its children in its own `Presence`,
          and the child here is this positioning div. With no animation on it,
          `Presence` unmounts the subtree the instant `open` goes false and the
          content's exit never runs. `modal.tsx` records the same thing at
          length.
        */}
        <div
          data-state={open ? "open" : "closed"}
          className="z-modal data-[state=open]:animate-dialog-fade-in data-[state=closed]:animate-dialog-fade-out fixed inset-0 flex items-center justify-center p-4"
        >
          <AlertDialogPrimitive.Content
            ref={content}
            // Focusable only so it can hold focus while the action runs.
            tabIndex={-1}
            onCloseAutoFocus={onCloseAutoFocus}
            onEscapeKeyDown={(event) => busy && event.preventDefault()}
            className="bg-surface data-[state=open]:animate-dialog-panel-in data-[state=closed]:animate-dialog-panel-out rounded-surface relative flex max-h-full w-full max-w-md flex-col overflow-y-auto p-6"
          >
            {icon && (
              <ModalMedallion tone={tone === "danger" ? "danger" : "primary"} className="mb-4">
                {icon}
              </ModalMedallion>
            )}
            <AlertDialogPrimitive.Title className="text-foreground mb-2 text-lg font-semibold">
              {title}
            </AlertDialogPrimitive.Title>
            <AlertDialogPrimitive.Description className="text-foreground-muted leading-prose mb-5 text-sm">
              {description}
            </AlertDialogPrimitive.Description>

            {reason && (
              <label className="mb-5 block">
                <span className="text-foreground-muted mb-1.5 block text-sm font-medium">
                  {reason.label}
                </span>
                <textarea
                  value={reasonText}
                  onChange={(event) => setReasonText(event.target.value)}
                  placeholder={reason.placeholder}
                  aria-required={reason.required}
                  rows={3}
                  className="border-border-strong bg-surface text-foreground shadow-theme-xs focus:border-ring rounded-control w-full border px-4 py-2.5 text-sm focus:outline-hidden"
                />
              </label>
            )}

            {/* Inside the dialog, where the operator is looking, and said
                aloud as it arrives. */}
            {failure && (
              <p role="alert" className="text-danger-strong leading-prose mb-5 text-sm">
                {failure}
              </p>
            )}
            <span role="status" className="sr-only">
              {busy ? t("pending") : ""}
            </span>

            {/* Cancel first in the tab order, and where Radix puts focus on
                open: the safe answer is the one a stray Enter gives. */}
            <div className="flex justify-end gap-3">
              <AlertDialogPrimitive.Cancel asChild>
                <Button variant="outline" aria-disabled={busy || undefined}>
                  {cancelLabel}
                </Button>
              </AlertDialogPrimitive.Cancel>
              <Button
                ref={action}
                variant={tone === "danger" ? "danger" : "primary"}
                loading={busy}
                disabled={reasonMissing}
                onClick={confirm}
              >
                {confirmLabel}
              </Button>
            </div>
          </AlertDialogPrimitive.Content>
        </div>
      </AlertDialogPrimitive.Portal>
    </AlertDialogPrimitive.Root>
  );
}
