"use client";

import { Lock } from "lucide-react";
import { useTranslations } from "next-intl";
import * as React from "react";

import { ROW_SWITCH_COARSE_PADDING_CLASS } from "@/components/ui/hit-slop";
import { InlineRefresh } from "@/components/ui/inline-refresh";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import type { AppError } from "@/lib/api/app-error";

export interface RecordSwitchProps extends Omit<
  React.ComponentPropsWithoutRef<"span">,
  "children" | "onChange" | "onError"
> {
  /** The value as the server last confirmed it. */
  checked: boolean;
  /**
   * Write it, and say whether the write landed.
   *
   * A promise rather than a callback with a result, because the component has
   * to know when the write **failed** in order to put the knob back — see the
   * class comment. Resolving means the server agreed; rejecting with an
   * `AppError` is what puts the message and the `requestId` in front of the
   * operator.
   */
  onChange: (checked: boolean) => void | Promise<void>;
  /**
   * What the boolean is, already translated — the column's own word.
   * *Published*, *Available*, *Enabled*.
   */
  label: string;
  /**
   * Which record this is, in its own words — a name, a title, a machine name.
   * Not translated, because it is the record's value and not the base's.
   *
   * Required, and it is the whole reason this component exists rather than a
   * bare `Switch` in a cell: twenty switches called *Available* are twenty
   * identical controls in a screen reader's list, and the column header that
   * distinguishes them is not read when the control is reached out of context.
   */
  record: string;
  /**
   * The operator may read this value but not change it.
   *
   * `schema-forms`' second shape, and deliberately not its fourth: the control
   * stays, keeps its tab stop, announces `aria-readonly` and refuses the
   * change. A switch is not a control that exists only to mutate — it is also
   * the display of the boolean, and somebody who may not flip it still has to
   * be able to read it. A record whose value this operator may not even *see*
   * is a cell the caller does not render, which is the rule
   * `DataTableSelection.selectable` follows one column over.
   */
  readOnly?: boolean;
}

/**
 * A boolean on a row that is written the moment it is flipped.
 *
 * No save button, no confirmation, no form — the affordance for a value an
 * operator changes twenty times in a sitting. Four things make it that rather
 * than a `Switch` somebody dropped into a `DataColumn.cell`, and each was a
 * question before it was code.
 *
 * ## The knob moves at once
 *
 * The obvious reading is that this is `InlineRefresh`'s case — *the stale value
 * stays visible* — and it is not. That rule protects information the operator
 * came to **read**. Here they came to **write**, and what is on screen is their
 * own input echoed back: a switch that does not move when it is pressed is a
 * broken switch, and holding it still until a server agrees is the failure
 * `loading-and-feedback` files under *an optimistic update — show the result
 * immediately*.
 *
 * What `InlineRefresh` does contribute is its indicator and its timing, which
 * is why it is still the thing wrapped around the control. `useDelayedFlag`
 * means a flip that resolves in 40 ms is completely silent, and one that takes
 * a second reports itself and stays reported for 400 ms rather than blinking.
 *
 * **No success toast.** Twenty flips is twenty toasts, and the knob has already
 * said so. `ux`'s rule about a toast that says what happened is about an action
 * whose outcome is not otherwise on screen.
 *
 * ## A second flip while one is in flight is refused
 *
 * Two writes racing to one boolean is a settlement this base cannot make on the
 * caller's behalf. The control carries `aria-busy` while it waits, and it is
 * **not** `disabled`: that costs the tab stop in the middle of an interaction,
 * over a window that is normally 200–500 ms.
 *
 * ## Failure puts the knob back, and says which record and what
 *
 * The component owns the report rather than handing the caller an `onError`,
 * and that is the decision rather than an implementation detail. *A silently
 * reverted toggle is worse than no toggle*, and a callback somebody can pass a
 * no-op to is exactly how one gets shipped. Reverting and reporting are one
 * act, so one component does both: the toast names the record, carries the
 * normalised `message`, and shows the `requestId` where the backend sent one.
 *
 * ```tsx
 * {
 *   id: "published",
 *   header: t("column.published"),
 *   cell: (row) => (
 *     <RecordSwitch
 *       checked={row.published}
 *       label={t("column.published")}
 *       record={row.name}
 *       onChange={(next) => publish(row.id, next)}
 *     />
 *   ),
 * }
 * ```
 */
export const RecordSwitch = React.forwardRef<HTMLSpanElement, RecordSwitchProps>(
  function RecordSwitch(
    { checked, onChange, label, record, readOnly = false, className, ...props },
    ref,
  ) {
    const t = useTranslations("cells");
    const toast = useToast();

    /**
     * What the knob is drawn from while a write is in flight, and `null` the
     * rest of the time.
     *
     * Not a copy of `checked` kept in step by an effect — `senior-frontend`
     * forbids syncing state from an effect, and the copy would fight a server
     * value that changed underneath it. `null` means *the prop is the truth*,
     * which is every moment except the few hundred milliseconds this component
     * is holding an answer nobody has confirmed.
     */
    const [optimistic, setOptimistic] = React.useState<boolean | null>(null);
    const [pending, setPending] = React.useState(false);

    const shown = optimistic ?? checked;

    async function flip(next: boolean) {
      // `readOnly` is announced by `aria-readonly` and ARIA is advisory: it
      // says what the control is, it does not stop the press. The refusal has
      // to be here. Same bargain `schema-forms` records for every control in
      // its second shape.
      if (readOnly || pending) return;

      setOptimistic(next);
      setPending(true);
      try {
        await onChange(next);
        // The prop is the truth again. The caller has refetched or written
        // through, and holding a copy past that is how a stale value survives
        // a refresh nobody asked this component about.
        setOptimistic(null);
      } catch (error) {
        setOptimistic(null);
        const app = error as Partial<AppError> | null;
        toast({
          variant: "error",
          title: t("switch-failed", { record }),
          description: typeof app?.message === "string" ? app.message : undefined,
          requestId: typeof app?.requestId === "string" ? app.requestId : undefined,
        });
      } finally {
        setPending(false);
      }
    }

    return (
      <span
        ref={ref}
        {...props}
        className={cn(
          "inline-flex items-center gap-1.5",
          // The half of the coarse-pointer answer that belongs to the row
          // rather than to the control. `Switch` reaches over for its 44px
          // target; this buys the 8px between one row's target and the next,
          // which reaching cannot. See `ROW_SWITCH_COARSE_PADDING`.
          ROW_SWITCH_COARSE_PADDING_CLASS,
          className,
        )}
      >
        <InlineRefresh refreshing={pending}>
          <Switch
            checked={shown}
            onCheckedChange={flip}
            aria-readonly={readOnly || undefined}
            aria-busy={pending || undefined}
            // One name carrying both facts, assembled through a message key so
            // a locale can put them in the order its grammar wants.
            aria-label={t("switch-label", { label, record })}
          />
        </InlineRefresh>
        {/*
          The mark a row has no `FormField` to draw for it.

          `schema-forms` deliberately leaves a switch unpainted — the lock
          glyph and the word come from `FormField`, because *"a switch, a
          radio group, a taxonomy tree and a media strip have no field box to
          paint, and painting the two toggles alone would have implied the
          other sixteen were editable."* That reasoning holds inside a form
          and there is no form here, so a read-only switch in a row was
          byte-for-byte an editable one that happens to be off — an operator
          would press it and watch nothing happen.

          The same glyph `FormField` uses, without its word: a row has no
          space for one, and the control announces `aria-readonly` from its
          own role, so the glyph is `aria-hidden` on exactly the terms
          `FormField` sets for it.
          */}
        {readOnly && (
          <Lock aria-hidden="true" className="text-foreground-subtle size-3.5 shrink-0" />
        )}
      </span>
    );
  },
);

export default RecordSwitch;
