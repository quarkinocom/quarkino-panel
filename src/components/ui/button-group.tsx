"use client";

import { cva, type VariantProps } from "class-variance-authority";
import * as React from "react";

import {
  joinRules,
  SEPARATOR_SLOT,
  separatorOrientation,
  type ButtonGroupOrientation,
} from "@/components/ui/button-group-join";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/cn";

/**
 * Controls joined into one visual unit.
 *
 * The base already has two rows of controls, and this is neither of them. The
 * difference is not the border:
 *
 * | | role | tab stops | what it may hold |
 * |---|---|---|---|
 * | `ToggleGroup` | `radiogroup`, or buttons carrying `aria-pressed` | one, arrows move inside | its own items |
 * | `Toolbar` | `toolbar` | one, arrows move inside | its own buttons |
 * | `ButtonGroup` | `group` | **one per control** | anything |
 *
 * `ToggleGroup` says a choice was made; `Toolbar` says these actions belong to
 * one surface and share a tab stop. This says only that these controls act on
 * one thing, and it makes no claim at all about what they are — which is why it
 * is the only one of the three that can hold a `Select`, a menu trigger and a
 * run of text in the same row. Everything it knows how to do is draw the join.
 *
 * **It draws that join itself.** Every source block this was ported from pushed
 * the work onto the call site — `rounded-l-control! rounded-r-none!` on the first
 * button, `rounded-none!` in the middle, `border-r-0` to collapse the shared
 * edge — and every one of those is backwards in Persian. The rules live in
 * `button-group-join.ts`, in logical properties, and no caller names a corner.
 */

/* ---- Group ----------------------------------------------------------- */

export const buttonGroupVariants = cva(
  [
    "relative isolate inline-flex",
    /**
     * The group never widens its container.
     *
     * Nothing in the source set survives a Persian label: the amount in block
     * 95 is `min-w-24` with no ceiling and the follower count in block 93 is
     * pinned at `h-5` with no truncation. `responsive` is flat about it — the
     * page body never scrolls sideways — so the group is capped and the segment
     * that holds variable-length content is the one that gives, which is
     * `ButtonGroupText`.
     */
    "max-w-full",
    /**
     * A segment gives rather than wraps.
     *
     * `min-w-0` lets a squeezed segment shrink past its own content, which it
     * cannot do by default as a flex item; `whitespace-nowrap` stops the label
     * breaking onto a second line, which would push it out of a row whose
     * height the group has fixed; and `overflow-hidden` keeps what is left
     * inside the segment's own box. The focus ring is unaffected — it is drawn
     * by the segment itself, outside its padding box, and clipped only by an
     * ancestor.
     */
    "[&>*]:min-w-0 [&>*]:overflow-hidden [&>*]:whitespace-nowrap",
  ],
  {
    variants: {
      orientation: {
        horizontal: "flex-row items-stretch",
        vertical: "flex-col items-stretch",
      },
      /**
       * The group owns the row's height.
       *
       * Every block sets it by hand — `h-9`, `h-9!`, `h-full` — because segments
       * of different heights are not one control, and a `Button` and a
       * `SelectTrigger` do not agree on one by themselves. Setting it here is
       * the only place that can be true of all of them at once.
       */
      /**
       * And the coarse pointer raises it, for the same reason.
       *
       * `Button` now carries a `pointer-coarse:min-h-(--tap-target)` floor, which is right
       * for a button on its own and — measured on `/catalog/ButtonGroup` under
       * `hasTouch` — breaks the `sm` group: the buttons grew to 44 and
       * `ButtonGroupText` stayed at 36, which is the run of different heights
       * the paragraph above says is not one control. In the vertical
       * orientation it is a notch in the middle of the run.
       *
       * The floor belongs here as well as on `Button` because the group owns
       * the height of segments that are **not** buttons and cannot inherit it:
       * a text run, a `SelectTrigger`, anything a caller puts in. `min-h`
       * rather than `h`, so a taller segment is still left alone.
       */
      size: {
        sm: [
          "text-theme-xs [&>*:not([data-slot=button-group-separator])]:h-9",
          "pointer-coarse:[&>*:not([data-slot=button-group-separator])]:min-h-(--tap-target)",
        ],
        md: "text-theme-sm [&>*:not([data-slot=button-group-separator])]:h-11",
      },
    },
    defaultVariants: { orientation: "horizontal", size: "md" },
  },
);

const ButtonGroupContext = React.createContext<{
  orientation: ButtonGroupOrientation;
  size: "sm" | "md";
}>({ orientation: "horizontal", size: "md" });

export interface ButtonGroupProps
  extends
    Omit<React.ComponentPropsWithoutRef<"div">, "role">,
    Omit<VariantProps<typeof buttonGroupVariants>, "orientation"> {
  /**
   * The group's own accessible name.
   *
   * Required with no default, for `Toolbar`'s reason and one that is stronger
   * here: the relationship this component asserts is drawn **only** in the
   * shared edge between its segments. An unnamed `role="group"` is walked past
   * silently by a screen reader, so without a name the grouping would exist for
   * sighted operators and for nobody else.
   */
  label: string;
  /**
   * Which way the segments run. `vertical` is a rail of actions down the inline
   * edge of a panel; the corners follow the group's axis, so it rounds its block
   * ends rather than its inline ones.
   * @default "horizontal"
   */
  orientation?: ButtonGroupOrientation;
}

export const ButtonGroup = React.forwardRef<HTMLDivElement, ButtonGroupProps>(function ButtonGroup(
  { className, label, orientation = "horizontal", size, children, ...props },
  ref,
) {
  const resolvedSize = size ?? "md";
  return (
    <ButtonGroupContext.Provider
      value={React.useMemo(
        () => ({ orientation, size: resolvedSize }),
        [orientation, resolvedSize],
      )}
    >
      <div
        ref={ref}
        role="group"
        aria-label={label}
        /**
         * `data-`, not `aria-orientation`.
         *
         * `role="group"` does not support it: ARIA lists `aria-orientation`
         * on `listbox`, `menu`, `radiogroup`, `tablist`, `toolbar` and the
         * rest of the roles whose arrow keys move between children, and a
         * group's do not. Setting it anyway is that finding repeated — an
         * ARIA attribute applied without checking what it was applied to,
         * which announces nothing and passes every check that only counts
         * attributes. The orientation is real, so it stays as data for CSS
         * and for a test to read.
         */
        data-orientation={orientation}
        data-slot="button-group"
        {...props}
        className={cn(
          buttonGroupVariants({ orientation, size: resolvedSize }),
          joinRules(orientation),
          className,
        )}
      >
        {children}
      </div>
    </ButtonGroupContext.Provider>
  );
});

/* ---- Text ------------------------------------------------------------ */

export interface ButtonGroupTextProps extends React.ComponentPropsWithoutRef<"div"> {
  /**
   * Announce the text as part of the group's reading rather than as a region of
   * its own. Off by default: a currency symbol or a unit is a label on the
   * control beside it, and a screen reader reaching it as loose text in a group
   * is the right outcome.
   */
  asStatus?: boolean;
}

/**
 * A segment that is not a control.
 *
 * Three of the eight blocks needed one — an amount between a symbol and a
 * currency picker, a follower count beside a Follow button, a "Live" badge after
 * an environment switch — and neither `ToggleGroup` nor `Toolbar` has anywhere
 * to put it. It is the reason this component holds more than buttons.
 *
 * **It paints its own background**, which block 91's did not: a `bg-transparent`
 * badge has its text measured against whatever happens to be behind it, and a
 * contrast checker then reads the page rather than the segment. `component-port`
 * lists this as one of the things no gate catches.
 *
 * It is also the segment that gives when the row will not fit — it is the only
 * one holding content whose length nobody controls. The truncation is on an
 * inner element rather than on this one, and that is not tidiness: an ellipsis
 * is `text-overflow`, which a flex container does not apply to its own items, so
 * `truncate` on the outer box clips silently and shows no ellipsis at all. A
 * segment holding several elements spaces them itself.
 */
export const ButtonGroupText = React.forwardRef<HTMLDivElement, ButtonGroupTextProps>(
  function ButtonGroupText({ className, asStatus, children, ...props }, ref) {
    const { size } = React.useContext(ButtonGroupContext);
    return (
      <div
        ref={ref}
        data-slot="button-group-text"
        role={asStatus ? "status" : undefined}
        {...props}
        className={cn(
          "relative inline-flex shrink items-center justify-center overflow-hidden",
          "bg-surface text-foreground-muted ring-border-strong ring-1 ring-inset",
          "font-medium",
          size === "sm" ? "px-3" : "px-4",
          className,
        )}
      >
        <span className="truncate">{children}</span>
      </div>
    );
  },
);

/* ---- Separator ------------------------------------------------------- */

/**
 * A stronger division than the shared edge.
 *
 * Two segments of the same fill have no edge between them to share — a row of
 * `variant="primary"` buttons is one continuous block of colour — so the
 * division has to be drawn. That is the whole of what this is for, and block 90
 * (a default action and the menu of its alternates) is the case that wants it.
 *
 * It takes its own axis from the group, perpendicular to it. `Separator` names
 * its long axis `orientation` and so does the group, which is exactly why the
 * flip lives in a tested function rather than in a ternary here.
 */
export const ButtonGroupSeparator = React.forwardRef<
  React.ComponentRef<typeof Separator>,
  Omit<React.ComponentPropsWithoutRef<typeof Separator>, "orientation">
>(function ButtonGroupSeparator({ className, ...props }, ref) {
  const { orientation } = React.useContext(ButtonGroupContext);
  return (
    <Separator
      ref={ref}
      orientation={separatorOrientation(orientation)}
      data-slot={SEPARATOR_SLOT}
      {...props}
      /**
       * `h-auto`, and only in a horizontal group.
       *
       * `Separator` spans its container on its long axis: `h-full w-px` for a
       * vertical rule, `h-px w-full` for a horizontal one. In a **row**, that
       * `height: 100%` resolves against a height nothing declared — the row is
       * as tall as its tallest child — so it collapses, **and it outranks
       * `align-self: stretch`**, so `self-stretch` alone does not save it.
       * Measured: `1px × 0`. In the DOM, invisible on screen, and passing every
       * gate this repo has, which is the argument for opening the page.
       *
       * A **column** has the opposite problem and therefore none: its cross
       * size is what `stretch` resolves, so `w-full` there is already right and
       * was measured at the group's full width. Taking it off as well would be
       * a fix for a defect that does not exist.
       *
       * `cn()` drops the percentage; `self-stretch` then does the work.
       */
      className={cn(
        "relative shrink-0 self-stretch",
        orientation === "horizontal" && "h-auto",
        className,
      )}
    />
  );
});
