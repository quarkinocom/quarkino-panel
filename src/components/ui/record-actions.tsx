"use client";

import { Ellipsis } from "lucide-react";
import { useTranslations } from "next-intl";
import * as React from "react";

import { ActionSheet } from "@/components/ui/action-sheet";
import { ConfirmDialog, type ConfirmDryRun } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useToast } from "@/components/ui/toast";
import { useIsMobile } from "@/hooks/useMediaQuery";
import { cn } from "@/lib/cn";
import type { AppError } from "@/lib/api/app-error";

/**
 * What a confirmation says, handed straight to `ConfirmDialog`.
 *
 * `description` is required there and stays required here: `ux` asks a
 * destructive confirmation to name **what** will be affected and **how many**,
 * and "Are you sure?" is the version of this that trains people to click
 * through the one that matters.
 */
export interface RecordActionConfirm {
  title: string;
  description: React.ReactNode;
  confirmLabel: string;
  cancelLabel: string;
  /** Where the backend records one, `ux` wants it in the form and not bolted on. */
  reason?: { label: string; placeholder?: string; required?: boolean };
  /** The word to type first, where nothing can undo the action. */
  typed?: string;
  /** What it would do, asked before it is done. */
  dryRun?: ConfirmDryRun;
  /** What stands under a refusal, in the dialog that shows it. */
  afterRefusal?: (error: unknown) => React.ReactNode;
}

interface RecordActionBase {
  /** Stable across renders. The React key, and never shown. */
  id: string;
  /** What the action is called, already translated. Use the verb. */
  label: string;
  /** Optional glyph beside the word. The word is what carries the meaning. */
  icon?: React.ReactNode;
  /**
   * Do it. A promise is awaited, so a failure is reported rather than
   * swallowed: behind a confirmation the dialog stays open, busy, until the
   * server answers, and a refusal is written inside it where the operator is
   * looking; without one it is a toast.
   *
   * `reason` arrives only from a confirmation that asked for one, and it is
   * threaded rather than dropped: `ux` calls the attributable reason *a
   * first-class part of the form*, and a dialog that collects one the action
   * never receives is worse than one that never asked.
   */
  onSelect: (reason?: string) => void | Promise<void>;
  confirm?: RecordActionConfirm;
}

/**
 * One thing an operator can do to one record.
 *
 * **A destructive action without a confirmation is a type error**, and that is
 * the mechanism rather than a lint rule or a runtime throw: `ErrorState`
 * already makes `onRetry` impossible on a 403 the same way, and a union the
 * compiler refuses cannot be shipped past a reviewer who was not looking.
 *
 * There is no `disabled`. An action this operator may not take is **absent** —
 * `schema-forms`' rule that a control existing only to mutate is not drawn
 * greyed out, and `DataTableSelection.selectable`'s reason one column over: a
 * greyed-out item is still an offer, and it is an offer the server will refuse.
 */
export type RecordAction =
  | (RecordActionBase & { tone?: "default" })
  | (RecordActionBase & { tone: "danger"; confirm: RecordActionConfirm });

export interface RecordActionsProps extends Omit<
  React.ComponentPropsWithoutRef<"div">,
  "children"
> {
  actions: readonly RecordAction[];
  /**
   * Which record these act on, in its own words.
   *
   * Required, and it is the trigger's accessible name: a page of twenty rows
   * otherwise offers twenty controls called "Actions", which is one control
   * repeated twenty times to anyone not using their eyes to tell the rows
   * apart.
   */
  record: string;
}

/**
 * Everything an operator can do to one row, behind one control.
 *
 * ## Why this is the only treatment the base offers
 *
 * The evidence for this component was sixteen list screens and it disagreed
 * with itself: three of them put one overflow menu on the row, two put three
 * icon buttons — edit, view, delete — and the product's own panel put an
 * actions button *and* a per-row refresh, which is already named as a defect.
 *
 * **The icon row is refused, and taking it apart is what settles it, because it
 * is not three actions:**
 *
 * | the icon | what it actually is | where this base already puts it |
 * |---|---|---|
 * | view | a navigation to the record | `Item`'s existing rule — *a row with its own actions is a static row whose title carries the link* |
 * | edit | a navigation to the record's page | the same link; `DetailShell` is the page it reaches |
 * | delete | an act that must not happen on one press | inside this menu, through `ConfirmDialog` |
 *
 * Two of the three are one link the row already owes and the third may not be
 * a bare click. What is left of the case for a visible button is the operator
 * taking the same action on fifty rows — and that is `BulkActionBar`, which
 * does it in one press rather than fifty.
 *
 * Three measurements, so the refusal is not taste:
 *
 * - **Labels.** `Toolbar` is this base's row of glyphs and its shared hint is
 *   `position: absolute` above the row. `DataTable` puts `overflow-y-auto` on
 *   the wrapper once it virtualises, so the hint is clipped for the top row —
 *   the same control labelled in a 25-row table and unlabelled in a 4,000-row
 *   one. A tooltip does not exist under a finger. An icon row therefore ships
 *   unlabelled controls; a menu says its actions in words.
 * - **Size.** Under a coarse pointer three compliant targets with
 *   `responsive`'s 8px between them is 148px of row width and a 64.5px row.
 *   This is one target.
 * - **Jitter.** Actions are absent rather than disabled, so an icon row's width
 *   and contents change from row to row, in a column meant to be scanned. A
 *   trigger is one button on every row.
 *
 * ## What it costs, stated rather than found later
 *
 * `Button size="icon"` is 36px, so **an actions column takes a `DataTable` row
 * from 44.5px to 56.5px.** That is the size arrived at by counting the
 * five places in this repo that had hand-rolled an icon button, and a seventh
 * size invented here to buy back 12px of row height is the duplication this
 * repo has already paid for four times. The coarse-pointer floor comes with it
 * — `min-h-11 min-w-11` on `Button`'s base — so nothing here computes a target.
 *
 * ```tsx
 * {
 *   id: "actions",
 *   header: t("column.actions"),
 *   headerHidden: true,
 *   cell: (row) => (
 *     <RecordActions
 *       record={row.name}
 *       actions={[
 *         { id: "duplicate", label: t("duplicate"), onSelect: () => duplicate(row.id) },
 *         {
 *           id: "delete",
 *           label: t("delete"),
 *           tone: "danger",
 *           onSelect: () => remove(row.id),
 *           confirm: {
 *             title: t("delete"),
 *             description: t("delete-description", { name: row.name }),
 *             confirmLabel: t("delete"),
 *             cancelLabel: t("cancel"),
 *           },
 *         },
 *       ]}
 *     />
 *   ),
 * }
 * ```
 */
export const RecordActions = React.forwardRef<HTMLDivElement, RecordActionsProps>(
  function RecordActions({ actions, record, className, ...props }, ref) {
    const t = useTranslations("cells");
    const toast = useToast();
    const mobile = useIsMobile();
    const [sheetOpen, setSheetOpen] = React.useState(false);
    const [confirming, setConfirming] = React.useState<string | null>(null);
    /**
     * So the confirmation can hand focus back to something still on screen.
     *
     * A menu closes on select, so by the time the dialog closes the item that
     * opened it has unmounted, and Radix's restoration lands on `<body>` — a
     * keyboard operator who confirms one row's delete is returned to the top of
     * the page. Measured in a keyboard-only walk before it was fixed, which is
     * the only way this shows up: it passes every gate and every click.
     */
    const triggerRef = React.useRef<HTMLButtonElement>(null);

    /**
     * A trigger that opens an empty menu is a promise the row could not keep,
     * and an operator who presses two of them learns to distrust the rest —
     * `DataTableExpansion.expandable`'s rule, and the reason this renders
     * nothing at all rather than a disabled control.
     */
    if (actions.length === 0) return null;

    const active = actions.find((action) => action.id === confirming);

    /**
     * The failure policy, shared with `RecordSwitch` on purpose: a write this
     * component started, that failed, is reported by this component. A file
     * with two failure policies is a file nobody can predict.
     */
    async function run(action: RecordAction) {
      try {
        await action.onSelect();
      } catch (error) {
        const app = error as Partial<AppError> | null;
        toast({
          variant: "error",
          title: t("action-failed", { action: action.label, record }),
          description: typeof app?.message === "string" ? app.message : undefined,
          requestId: typeof app?.requestId === "string" ? app.requestId : undefined,
        });
      }
    }

    const choose = (action: RecordAction) => {
      if (action.confirm) setConfirming(action.id);
      else void run(action);
    };

    const destructiveIndex = actions.findIndex((action) => action.tone === "danger");

    return (
      <div ref={ref} {...props} className={cn("flex items-center justify-end", className)}>
        {mobile ? (
          // The same trigger under the same name; only what it opens differs.
          <>
            <Button
              ref={triggerRef}
              size="icon"
              variant="ghost"
              aria-haspopup="dialog"
              aria-expanded={sheetOpen}
              aria-label={t("actions-label", { record })}
              onClick={() => setSheetOpen(true)}
            >
              <Ellipsis aria-hidden="true" className="size-4" />
            </Button>
            <ActionSheet
              open={sheetOpen}
              onOpenChange={setSheetOpen}
              title={record}
              items={actions}
              onSelect={(id) => {
                const action = actions.find((one) => one.id === id);
                if (action) choose(action);
              }}
              onCloseAutoFocus={(event) => {
                event.preventDefault();
                // A confirmation that has just opened keeps the focus it took.
                if (confirming === null) triggerRef.current?.focus();
              }}
            />
          </>
        ) : (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                ref={triggerRef}
                size="icon"
                variant="ghost"
                aria-label={t("actions-label", { record })}
              >
                <Ellipsis aria-hidden="true" className="size-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {actions.map((action, index) => (
                <React.Fragment key={action.id}>
                  {/* The destructive one is fenced off rather than merely
                    coloured. `a11y-rtl` forbids signalling by colour alone,
                    and a separator is the part of that signal a reader who
                    cannot see the red still gets. */}
                  {index === destructiveIndex && index > 0 && <DropdownMenuSeparator />}
                  <DropdownMenuItem
                    onSelect={() => choose(action)}
                    // The item's own variant now, where this was a fifth
                    // hand-rolled copy — and the one that measured worst: it kept
                    // `text-danger` on the highlight fill, which is 4.44:1 in
                    // light and 3.68:1 in dark.
                    variant={action.tone === "danger" ? "destructive" : "default"}
                  >
                    {action.icon && (
                      <span aria-hidden="true" className="flex shrink-0 items-center">
                        {action.icon}
                      </span>
                    )}
                    {/* `min-w-0` so a long label can wrap inside the menu's width cap
                      rather than pushing the surface wider than the viewport —
                      the defect this found on a 375px screen in English. It
                      wraps and does not truncate: a command nobody can read is
                      not a command. */}
                    <span className="min-w-0 flex-1">{action.label}</span>
                  </DropdownMenuItem>
                </React.Fragment>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        )}

        {active?.confirm && (
          <ConfirmDialog
            open
            // The dialog refuses to close while the action runs, so this
            // never races a pending write.
            onOpenChange={(next) => {
              if (!next) setConfirming(null);
            }}
            tone={active.tone === "danger" ? "danger" : "default"}
            title={active.confirm.title}
            description={active.confirm.description}
            confirmLabel={active.confirm.confirmLabel}
            cancelLabel={active.confirm.cancelLabel}
            reason={active.confirm.reason}
            typed={active.confirm.typed}
            dryRun={active.confirm.dryRun}
            afterRefusal={active.confirm.afterRefusal}
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              triggerRef.current?.focus();
            }}
            // Handed back rather than run here: the dialog waits on it, and
            // keeps a refusal in front of the operator instead of closing.
            onConfirm={(reason) => active.onSelect(reason)}
          />
        )}
      </div>
    );
  },
);

export default RecordActions;
