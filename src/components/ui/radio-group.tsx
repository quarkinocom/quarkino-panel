"use client";

import { Check } from "lucide-react";
import * as RadioGroupPrimitive from "@radix-ui/react-radio-group";
import { cva } from "class-variance-authority";
import * as React from "react";

import { useFormField } from "@/components/ui/form-field";
import { cn } from "@/lib/cn";

/**
 * Two treatments of one control, and deliberately the two `Checkbox` already
 * has minus the one that makes no sense here.
 *
 * - `box` is the 20px circle, the default, and unchanged.
 * - `card` makes the whole surface the target, circle tucked at the
 *   inline-end, for choosing among a handful of rich things — a plan, a
 *   shipping method, a role.
 *
 * `Checkbox`'s `icon` has no counterpart. A glyph pair works there because a
 * checkbox is on or off *by itself*; one radio out of several is chosen by
 * comparison with its siblings, and a row of glyphs with one of them filled is
 * a state you have to look at the others to read.
 */
export type RadioAppearance = "box" | "card" | "swatch";

/**
 * The circle's shape, shared by the two elements that can be one.
 *
 * A constant rather than a base in each `cva`, for the reason `checkbox.tsx`
 * gives for `BOX_SHAPE`: a radius changed in one place must not leave a card's
 * circle a different shape from a bare one.
 */
const CIRCLE_SHAPE =
  "border-control border-border-strong flex h-5 w-5 shrink-0 items-center justify-center rounded-full transition";

/**
 * The root, per appearance.
 *
 * No tones, and that is a decision rather than an omission. `Checkbox`'s six
 * exist for a set where every box is independent — a severity filter — and a
 * tone there is emphasis on a word that is already beside it. In a group where
 * **exactly one** item is chosen, a per-option colour is a legend rather than
 * emphasis: six differently coloured options say nothing at all about which
 * one is selected, and the thing the operator has to be able to see is which
 * one is selected. Selection is `primary`, once.
 */
const radioItemVariants = cva(
  [
    "group/radio transition-colors",
    "focus-visible:outline-ring focus-visible:outline-2 focus-visible:outline-offset-2",
    "disabled:cursor-not-allowed disabled:opacity-50",
  ],
  {
    variants: {
      appearance: {
        // The root *is* the circle, so it carries the whole shape.
        // `tap-area`: `Checkbox` grows its 20px box to a finger's width and
        // this, its twin, did not — 21px at a touch.
        box: [CIRCLE_SHAPE, "tap-area data-[state=checked]:border-primary"],
        // `text-start`, because a card's content is a paragraph and a button
        // centres its text by default — which reads as a mistake in English
        // and as a different mistake in Persian.
        // A colour *is* the option here, which is the one case the "no tones"
        // rule above does not argue against. That rule refuses a per-option
        // colour because six coloured options say nothing about which one is
        // selected — and it is still right, so selection is a ring and a tick
        // rather than the fill. What the caller paints is the choice; what this
        // draws is which choice was made.
        swatch: [
          "tap-area size-8 shrink-0 rounded-full border-2 border-transparent",
          "flex items-center justify-center",
          "data-[state=checked]:border-foreground",
        ],
        card: [
          // `grow` and **not** `w-full`, which is where `Checkbox`'s card can
          // be copied and this one cannot. A checkbox card is always in a
          // stack; a radio card has an axis, and `w-full` inside a
          // `flex-wrap` row gives every card its own line at every width —
          // so `orientation="horizontal"` drew a vertical list, which is the
          // one thing that prop exists to decide. Found by looking at the
          // page; every gate passed it, because a stack of cards is a
          // perfectly good-looking stack of cards.
          //
          // `grow` is safe on both axes: it fills the line in a row, and in a
          // column it would grow the *height*, of which a group with no fixed
          // height has none to distribute. The column stretches its children
          // to the full width on its own, which is what `w-full` was doing.
          "flex grow items-start gap-3 rounded-panel border border-border p-3 text-start",
          // Scoped to `unchecked` for the reason `checkbox.tsx` scopes its
          // own: a selected card already paints a tinted surface, and an
          // unscoped hover would land on top of it — leaving whether the tint
          // or the hover wins to the order two class strings happened to be
          // concatenated in.
          "bg-surface data-[state=unchecked]:hover:bg-surface-raised",
          "data-[state=checked]:border-primary data-[state=checked]:bg-primary-subtle",
        ],
      },
    },
    defaultVariants: { appearance: "box" },
  },
);

/**
 * The group is one tab stop and arrow keys move between options — which is what
 * a radio group is supposed to do, and what a set of hand-rolled inputs each
 * carrying their own tabindex does not.
 */
export const RadioGroup = React.forwardRef<
  React.ComponentRef<typeof RadioGroupPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof RadioGroupPrimitive.Root>
>(function RadioGroup({ className, orientation = "horizontal", ...props }, ref) {
  // `radiogroup` is one of the roles ARIA defines `aria-readonly` on, which is
  // what moves this control off `schema-forms`' shape 4: the group announces
  // the state, keeps every tab stop, and the binding above refuses the change
  // — because ARIA announces and never refuses.
  const field = useFormField({ role: "radiogroup" });
  return (
    <RadioGroupPrimitive.Root
      ref={ref}
      // Stated rather than left undefined: arrow-key navigation depends on the
      // group knowing which axis it runs along, and an unset orientation left
      // every arrow key inert.
      orientation={orientation}
      {...field}
      {...props}
      className={cn(
        orientation === "vertical"
          ? "flex flex-col gap-3"
          : // `items-stretch`, not `items-center`, so a row of cards of
            // different content lengths is a row of equal-height cards rather
            // than a row of boxes hanging off a shared middle. A bare circle
            // is 20px whatever the alignment, so this costs `box` nothing.
            "flex flex-wrap items-stretch gap-6",
        className,
      )}
    />
  );
});

type RadioItemRootProps = Omit<
  React.ComponentPropsWithoutRef<typeof RadioGroupPrimitive.Item>,
  "children"
>;

/**
 * A discriminated union rather than an optional `children`, which is the shape
 * `checkbox.tsx` settled on for the identical problem: a `card` with nothing in
 * it is an empty box somebody has to click on faith, and children handed to a
 * `box` would be silently dropped.
 */
export type RadioGroupItemProps = RadioItemRootProps &
  (
    | { appearance?: "box"; children?: never }
    /**
     * A colour the caller paints, on the root, through `style`.
     *
     * `children?: never` for the same reason `box` has it: what a swatch shows
     * is the colour, and the tick is this component's own. The caller owes it
     * an `aria-label`, because a colour has no text and a swatch with no name
     * is an unnamed control — and a *number* rather than a hue or a status, for
     * the reasons `dashboard/accents.ts` sets out at length.
     */
    | { appearance: "swatch"; children?: never }
    | {
        appearance: "card";
        /**
         * The card's content, which is **inside** the radio and is therefore
         * its accessible name — which is why a card needs no label beside it,
         * and why wrapping one in a `<label>` announces it twice.
         *
         * Nothing interactive goes in here. The card is the button, and a
         * button inside a button is neither — the same line `Checkbox` and
         * `Card` both already carry. The source this came from puts a
         * `RadioGroupItem` and a `Badge` inside a `<label>` for exactly this
         * content; the badge is drawn, and it is not a control.
         */
        children: React.ReactNode;
      }
  );

export const RadioGroupItem = React.forwardRef<
  React.ComponentRef<typeof RadioGroupPrimitive.Item>,
  RadioGroupItemProps
>(function RadioGroupItem({ className, appearance = "box", children, ...props }, ref) {
  return (
    <RadioGroupPrimitive.Item
      ref={ref}
      {...props}
      className={cn(radioItemVariants({ appearance }), className)}
    >
      {appearance === "swatch" ? (
        /* Radix renders the indicator only while checked, so the tick needs no
           state variant — and it is drawn in the *surface* colour rather than
           in white, which was measured in both themes: white is fine in light,
           where `--color-surface` is white, and fails on four of the six
           dashboard accents in dark, where the accents lighten and white drops
           to 2.35–2.76 against the 3:1 a graphical object owes. Surface makes
           the tick a hole in the swatch instead of a mark on it. */
        <RadioGroupPrimitive.Indicator>
          <Check aria-hidden="true" className="text-surface size-4" />
        </RadioGroupPrimitive.Indicator>
      ) : appearance === "card" ? (
        <>
          <span className="min-w-0 flex-1">{children}</span>
          {/* The circle, drawn as a *child* here rather than as the root — so
              its checked colour needs the `group-` form. Written the way the
              root writes it, it compiles, lints, and simply never paints:
              a Tailwind `group-*` variant matches descendants and never the
              element carrying the group. */}
          <span
            className={cn(
              CIRCLE_SHAPE,
              "group-data-[state=checked]/radio:border-primary ms-auto self-start",
            )}
          >
            <RadioDot />
          </span>
        </>
      ) : (
        <RadioDot />
      )}
    </RadioGroupPrimitive.Item>
  );
});

/**
 * Radix renders the indicator only while the item is checked, so the dot needs
 * no state variant of its own in either appearance.
 */
function RadioDot() {
  return <RadioGroupPrimitive.Indicator className="bg-primary h-2.5 w-2.5 rounded-full" />;
}
