"use client";

import * as AlertDialogPrimitive from "@radix-ui/react-alert-dialog";
import { TriangleAlert, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import * as React from "react";

import { usePortalContainer } from "@/components/ui/portal-container";
import { Button } from "@/components/ui/button";
import { DialogHandle } from "@/components/ui/dialog-handle";
import { DIALOG_ACTIONS_CLASS, DIALOG_CLOSE_CLASS } from "@/components/ui/dialog-parts";
import { Input } from "@/components/ui/input";
import { ModalMedallion } from "@/components/ui/modal";
import { scrollRegion } from "@/components/ui/scroll-region";
import { Spinner } from "@/components/ui/spinner";
import { useCountdown } from "@/hooks/useNow";
import { cn } from "@/lib/cn";
import { toLatinDigits, toLocaleDigits } from "@/lib/format";

/** What an action would do, asked of the server before it is done. */
export interface ConfirmDryRun {
  /** Heads the list, e.g. what will change. Already translated. */
  title: string;
  /** Asks. Runs when the dialog opens, and again when the operator retries. */
  run: () => Promise<readonly React.ReactNode[]>;
}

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
   * A word the operator types before the action is allowed, for a deletion
   * nothing can bring back. Shown in the panel's digits and matched in either.
   */
  typed?: string;
  /** Other spellings that are taken as the word too, such as the word in another script. */
  typedAlso?: readonly string[];
  /** Shows what would happen first. The action waits for the answer. */
  dryRun?: ConfirmDryRun;
  /** Whatever the decision needs besides: where to move things, a warning. */
  children?: React.ReactNode;
  /** What stands under a refusal: where the thing in the way can be seen. */
  afterRefusal?: (error: unknown) => React.ReactNode;
  /** The action is not ready, because a field in `children` is not. */
  disabled?: boolean;
  /**
   * The glyph beside the title, in a `ModalMedallion` this component builds.
   * An alert sign unless the caller names one; its tone comes from `tone`, so
   * a destructive confirmation cannot end up with a reassuring glyph.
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
  typed,
  typedAlso,
  dryRun,
  children,
  afterRefusal,
  disabled = false,
  onCloseAutoFocus,
  pending = false,
}: ConfirmDialogProps) {
  const container = usePortalContainer();
  const t = useTranslations("confirm-dialog");
  const tModal = useTranslations("ui.modal");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  // Keyed on `open` rather than cleared by an effect: remounting resets the
  // field for free, and `senior-frontend` forbids syncing state from an effect.
  const [reasonText, setReasonText] = React.useState("");
  const reasonMissing = !!reason?.required && reasonText.trim() === "";
  const [typedText, setTypedText] = React.useState("");
  const typedMissing =
    typed !== undefined &&
    ![typed, ...(typedAlso ?? [])].some(
      (word) => toLatinDigits(typedText.trim()) === toLatinDigits(word),
    );
  const [dryRunReady, setDryRunReady] = React.useState(!dryRun);
  const [waiting, setWaiting] = React.useState(false);
  const [failure, setFailure] = React.useState<string | null>(null);
  const [refusal, setRefusal] = React.useState<unknown>(null);
  const busy = pending || waiting;
  const [retryAt, setRetryAt] = React.useState<number | null>(null);
  const left = useCountdown(retryAt) ?? 0;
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
        setRefusal(error);
        const until = (error as { retryAt?: unknown } | null)?.retryAt;
        setRetryAt(typeof until === "number" ? until : null);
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
        <AlertDialogPrimitive.Overlay className="z-modal bg-overlay data-[state=open]:animate-dialog-fade-in data-[state=closed]:animate-dialog-fade-out fixed inset-0" />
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
          className="z-modal dialog-stage data-[state=open]:animate-dialog-fade-in data-[state=closed]:animate-dialog-fade-out"
        >
          <AlertDialogPrimitive.Content
            ref={content}
            // Focusable only so it can hold focus while the action runs.
            tabIndex={-1}
            onCloseAutoFocus={onCloseAutoFocus}
            onEscapeKeyDown={(event) => busy && event.preventDefault()}
            className="bg-surface dialog-panel dialog-motion relative flex w-full flex-col overflow-hidden max-md:max-w-none md:max-w-md"
          >
            {!busy && <DialogHandle onDismiss={() => onOpenChange(false)} />}
            <div className="flex shrink-0 items-start gap-2.5 px-4 pt-6 md:px-6">
              <ModalMedallion tone={tone === "danger" ? "danger" : "primary"}>
                {icon ?? <TriangleAlert />}
              </ModalMedallion>
              <AlertDialogPrimitive.Title className="text-foreground text-theme-lg min-w-0 flex-1 pt-1.5 font-bold">
                {title}
              </AlertDialogPrimitive.Title>
              {/* A plain button and not a second `Cancel`: Radix focuses the
                  last `Cancel` it met, and that has to be the one in the row
                  of actions. */}
              <button
                type="button"
                aria-label={tModal("close")}
                disabled={busy}
                onClick={() => onOpenChange(false)}
                className={cn(DIALOG_CLOSE_CLASS, "disabled:opacity-50")}
              >
                <X aria-hidden="true" className="size-4.5" />
              </button>
            </div>

            <div
              {...scrollRegion(tCommon("scroll-content"))}
              className="focus-visible:outline-ring flex min-h-0 flex-col gap-4 overflow-y-auto px-4 py-4 *:shrink-0 focus-visible:outline-2 focus-visible:-outline-offset-2 md:px-6"
            >
              <AlertDialogPrimitive.Description className="text-foreground-muted leading-prose text-sm">
                {description}
              </AlertDialogPrimitive.Description>
              {children}
              {dryRun && <DryRun dryRun={dryRun} onReady={setDryRunReady} />}

              {reason && (
                <label className="block">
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
                <p role="alert" className="text-danger-strong leading-prose text-sm">
                  {failure}
                </p>
              )}
              {failure && afterRefusal?.(refusal)}
            </div>

            <span role="status" className="sr-only">
              {busy ? t("pending") : ""}
            </span>

            <div className="border-border-strong max-md:pb-sheet-footer flex shrink-0 flex-col gap-3 border-t px-4 py-3 md:px-6 md:py-4">
              {typed !== undefined && (
                <label className="flex flex-col gap-1.5">
                  <span className="text-foreground text-sm font-medium">
                    {t.rich("typed", {
                      word: () => <bdi className="font-semibold">{shownWord(typed, locale)}</bdi>,
                    })}
                  </span>
                  <Input
                    value={typedText}
                    onChange={(event) => setTypedText(event.target.value)}
                    placeholder={shownWord(typed, locale)}
                    dir="auto"
                    autoComplete="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    disabled={busy}
                  />
                </label>
              )}
              {/* Cancel first in the tab order, and where Radix puts focus on
                  open: the safe answer is the one a stray Enter gives. */}
              <div className={cn(DIALOG_ACTIONS_CLASS, "flex justify-end")}>
                <AlertDialogPrimitive.Cancel asChild>
                  <Button variant="outline" aria-disabled={busy || undefined}>
                    {cancelLabel}
                  </Button>
                </AlertDialogPrimitive.Cancel>
                <Button
                  ref={action}
                  variant={tone === "danger" ? "danger" : "primary"}
                  loading={busy}
                  disabled={disabled || reasonMissing || typedMissing || !dryRunReady || left > 0}
                  onClick={confirm}
                >
                  {left > 0 ? t("wait", { seconds: left }) : confirmLabel}
                </Button>
              </div>
            </div>
          </AlertDialogPrimitive.Content>
        </div>
      </AlertDialogPrimitive.Portal>
    </AlertDialogPrimitive.Root>
  );
}

/**
 * The word in the panel's own digits, unless it has a Latin letter in it: a
 * code keeps the digits it is written with everywhere else.
 */
function shownWord(word: string, locale: string): string {
  return /[a-z]/i.test(word) ? word : toLocaleDigits(word, locale);
}

type DryRunState =
  | { status: "asking" }
  | { status: "answered"; items: readonly React.ReactNode[] }
  | { status: "failed" };

function DryRun({ dryRun, onReady }: { dryRun: ConfirmDryRun; onReady: (ready: boolean) => void }) {
  const t = useTranslations("confirm-dialog");
  const [state, setState] = React.useState<DryRunState>({ status: "asking" });
  const [attempt, setAttempt] = React.useState(0);
  // Read at call time: a caller writes the object inline, and asking again on
  // every render of the page behind would be a request per render.
  const latest = React.useRef(dryRun);
  React.useEffect(() => {
    latest.current = dryRun;
  });

  React.useEffect(() => {
    let current = true;
    latest.current.run().then(
      (items) => {
        if (!current) return;
        setState({ status: "answered", items });
        onReady(true);
      },
      () => current && setState({ status: "failed" }),
    );
    return () => {
      current = false;
    };
  }, [attempt, onReady]);

  return (
    <section className="border-border rounded-panel border p-3" aria-live="polite">
      <p className="text-foreground text-sm font-medium">{dryRun.title}</p>
      {state.status === "asking" && (
        <p className="text-foreground-muted mt-2 flex items-center gap-2 text-sm">
          <Spinner size="sm" />
          {t("dry-run-asking")}
        </p>
      )}
      {state.status === "failed" && (
        <div className="mt-2 flex flex-col items-start gap-2">
          <p className="text-danger-strong text-sm">{t("dry-run-failed")}</p>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              setState({ status: "asking" });
              setAttempt((count) => count + 1);
            }}
          >
            {t("dry-run-retry")}
          </Button>
        </div>
      )}
      {state.status === "answered" && (
        <ul className="text-foreground-muted mt-2 flex list-disc flex-col gap-1 ps-5 text-sm">
          {state.items.map((item, index) => (
            <li key={index}>{item}</li>
          ))}
        </ul>
      )}
    </section>
  );
}
