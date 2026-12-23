"use client";

import { cva, type VariantProps } from "class-variance-authority";
import * as React from "react";

import { cn } from "@/lib/cn";
import { isolateLatin, scriptDirection } from "@/lib/format";

/**
 * Whether the group around a field is switched off.
 *
 * A `<fieldset disabled>` already reaches every control inside it — that is
 * what the element is for, and it needs no JavaScript. What it cannot reach is
 * the *label*, which is not a form control and takes no `:disabled`. So a
 * disabled group used to draw faded inputs under full-strength labels, which
 * reads as half a decision.
 *
 * `FormField` reads this and treats it exactly as its own `disabled` prop, so
 * the group's claim and the field's are the same claim. Defaulting to `false`
 * is what keeps every `FormField` outside a `FieldSet` unchanged.
 */
export const FieldSetContext = React.createContext(false);

/** True when an enclosing `FieldSet` is disabled. */
export function useFieldSetDisabled(): boolean {
  return React.useContext(FieldSetContext);
}

/**
 * Two treatments of one group.
 *
 * - `plain` is a legend over a stack, for a group inside something that
 *   already draws a box: a row of a repeater, a dialog, a card of its own.
 * - `card` is a form's section: the group *is* the card, and the legend is its
 *   header, inside the border. A legend in a bordered fieldset is drawn on the
 *   border by the browser, cut into it; floated across the full width it leaves
 *   that slot and sits inside like any other first line, while staying the
 *   first child and so still the group's name. What follows clears it.
 */
export const fieldSetVariants = cva("min-w-0", {
  variants: {
    variant: {
      plain: "",
      card: "rounded-surface border-border bg-surface border p-4 sm:p-5",
    },
  },
  defaultVariants: { variant: "plain" },
});

export interface FieldSetProps
  extends React.ComponentPropsWithoutRef<"fieldset">, VariantProps<typeof fieldSetVariants> {
  /**
   * What the group is called. Becomes the `<legend>`, which is what gives the
   * whole group its accessible name.
   */
  legend: React.ReactNode;
  /** One line about the group. Associated with it, not merely printed under it. */
  description?: React.ReactNode;
}

/**
 * Several fields that belong together, named once.
 *
 * A real `<fieldset>` and a real `<legend>`, for the reason
 * `component-standards` gives for preferring a native element: the grouping
 * and the name are the platform's, `disabled` reaches every control inside for
 * free, and nothing here has to be remembered at a call site.
 *
 * Three things about the markup are not stylistic:
 *
 * - **The `<legend>` is the first child.** It is only a legend in that
 *   position; anywhere else it is a `<legend>`-shaped block with no relation to
 *   the group. The source this was ported from puts a description before it,
 *   which works only because its `FieldSet` is a `<div role="group">`.
 * - **The description is associated, not just printed.** A `<fieldset>` takes
 *   its name from the legend and nothing at all from the paragraph under it, so
 *   the description reaches a screen reader through `aria-describedby` or it
 *   does not reach one.
 * - **`min-w-0`.** A `<fieldset>` carries `min-inline-size: min-content` in the
 *   user-agent stylesheet, which is the one element in this repo that refuses
 *   to shrink below its widest child on its own. Left alone it is a group that
 *   pushes the page sideways whenever a field holds an identifier with no break
 *   opportunity in it — the failure `responsive` names, arriving from the
 *   browser rather than from a missing `min-w-0` on a flex child.
 *
 * The children are stacked. A run of them that belongs side by side goes in a
 * `FieldRow`.
 */
export const FieldSet = React.forwardRef<HTMLFieldSetElement, FieldSetProps>(function FieldSet(
  { legend, description, disabled, variant, className, children, ...props },
  ref,
) {
  const base = React.useId();
  const descriptionId = description ? `${base}-description` : undefined;
  const card = variant === "card";

  return (
    <FieldSetContext.Provider value={disabled === true}>
      <fieldset
        ref={ref}
        disabled={disabled}
        aria-describedby={descriptionId}
        {...props}
        className={cn(fieldSetVariants({ variant }), className)}
      >
        {/* A group is named by the same field metadata its children are, so
            the heading takes its direction from the text — and on a span rather
            than on the block, for the reason `form-field.tsx` sets out at
            length: `dir` on a block moves the alignment too, and alignment
            inside a form belongs to the page. */}
        <legend
          className={cn(
            "text-theme-sm",
            card ? "float-start w-full font-semibold" : "font-medium",
            disabled ? "text-foreground-subtle" : "text-foreground",
          )}
        >
          <ForeignText text={legend} />
        </legend>
        {description && (
          <p
            id={descriptionId}
            className={cn(
              "text-theme-xs text-foreground-subtle mt-1.5",
              card && "text-theme-sm text-foreground-muted clear-both pt-3",
            )}
          >
            <ForeignText text={description} />
          </p>
        )}
        <div className={cn("mt-4 flex flex-col gap-4", card && "clear-both pt-1")}>{children}</div>
      </fieldset>
    </FieldSetContext.Provider>
  );
});

/**
 * Fields that sit beside each other, and stack when there is no room for that.
 *
 * **No column count, and no breakpoint.** The source this came from writes
 * `grid grid-cols-2` three times, and the usual repair is `sm:grid-cols-2` —
 * both are wrong here for the same reason, which the catalogue proves on every
 * entry: a matrix cell is about 296px wide *at any viewport*, so a rule keyed
 * on the window puts two 192px inputs into a box that has never been able to
 * hold them. The container is the signal.
 *
 * `repeat(auto-fit, minmax(min(12rem, 100%), 1fr))` says that directly — as
 * many equal tracks as fit at 12rem each, and one track when they do not fit.
 * The `min(…, 100%)` is what stops the floor overflowing a container narrower
 * than 12rem. A row of two children is therefore two columns wherever two fit
 * and a stack everywhere else, with no prop to get wrong, and a row of four is
 * four, three or one according to the room it is given.
 *
 * A field that must have the whole width is simply not in a row.
 */
export const FieldRow = React.forwardRef<HTMLDivElement, React.ComponentPropsWithoutRef<"div">>(
  function FieldRow({ className, ...props }, ref) {
    return <div ref={ref} {...props} className={cn("field-row", className)} />;
  },
);

/**
 * Text a backend may have named, in its own direction: right to left when it
 * holds any Persian, with its Latin runs isolated, and decided by its first
 * letter otherwise. On an inline span, so the column keeps the page's alignment.
 */
export function ForeignText({ text }: { text: React.ReactNode }) {
  return (
    <span dir={scriptDirection(text)}>{typeof text === "string" ? isolateLatin(text) : text}</span>
  );
}
