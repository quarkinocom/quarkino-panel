"use client";

import { cva, type VariantProps } from "class-variance-authority";
import { X } from "lucide-react";
import * as React from "react";

import { BADGE_REMOVE_CONTROL_SIZE, hitSlop } from "@/components/ui/hit-slop";
import type { StatusTone } from "@/components/ui/status-chip";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { cn } from "@/lib/cn";

/**
 * The same six tones as `StatusChip`, and deliberately not a seventh.
 *
 * This component arrived from the template with `primary | success | error |
 * warning | info | light | dark` — three palette *families* and two lightness
 * steps wearing the costume of meaning. `light` and `dark` say nothing about
 * what the badge is for, and `error` is the name of a colour ramp in
 * `globals.css` rather than a thing an operator reads.
 *
 * Sharing `StatusTone` is what stops the panel growing two vocabularies for
 * one idea: a record that is `warning` in a chip cannot be `error` in a badge
 * two components away.
 */
export type BadgeTone = StatusTone;

/**
 * Three appearances, all measured, none white-by-default.
 *
 * `subtle` is a tint with the family's readable step on it. `solid` is the
 * fill with the ink that can be read *on* that fill — which is near-black for
 * every status family except danger in light, because a saturated colour is a
 * squeeze: measured across the ramp, no step of any status family carries both
 * white and near-black at 4.5:1. White on `--color-warning` is 2.34:1, and the
 * template shipped exactly that on all six.
 *
 * `neutral` solid is the page's own foreground rather than a grey step: the
 * template used `bg-gray-500 text-white` (2.57:1), and a grey dark enough for
 * white text in light is a grey invisible in dark.
 *
 * ## `outline`, and what it is instead of
 *
 * Five source blocks were handed over and every one of them was built on a
 * bordered badge sitting on the page's own ground — a treatment this base did
 * not have. Three of the five were the *same* block in three palette steps,
 * each wrapped in a top glow of three blurred radial gradients and a
 * per-character label reveal. Both of those are refused and the reasons are on
 * the short version is that the glow paints outside the badge's own box,
 * where every home a badge has — a table cell, an `Item` row, a `ScrollArea` —
 * either clips it or lets it land on the row above, and the reveal needs
 * `inline-block` per character, which ends the shaping run and takes Persian
 * apart into its isolated letterforms.
 *
 * What survives is the readable half: a border in the tone, no fill, and the
 * `-strong` ink. Measured from the tokens rather than eyed — the ink clears
 * 4.5:1 on `background`, `surface`, `surface-sunken` and `surface-raised` in
 * both themes, the worst being success on raised in light at 4.91 — and the
 * border, which is the tone's own fill, clears the 3:1 non-text bar
 * everywhere, worst 3.16. `neutral` keeps `border-strong`, as `Button`'s
 * outline already does, because a neutral badge's information is its word.
 *
 * ## Why the border is on the base rather than only on `outline`
 *
 * A `ring` would have cost no layout at all, and it is the wrong answer here:
 * `e2e/visual.spec.ts` records `border-color`, `border-style` and
 * `border-width` and records **no** `box-shadow`, so a ring would leave the
 * outline variant's entire visual identity invisible to the gate — the hole
 * The rule closed for twenty-one entries, reopened deliberately. So every variant
 * carries a border and the other two paint it `transparent`, which costs the
 * existing badge two pixels in each axis and is a line in the baseline diff.
 */
export const badgeVariants = cva(
  "rounded-control inline-flex max-w-full min-w-0 items-center justify-center gap-1 border font-medium whitespace-nowrap",
  {
    variants: {
      variant: {
        subtle: "border-transparent",
        solid: "border-transparent",
        outline: "bg-transparent",
      },
      tone: {
        neutral: "",
        info: "",
        progress: "",
        success: "",
        warning: "",
        danger: "",
      },
      size: {
        sm: "py-0.5 text-theme-xs",
        md: "py-0.5 text-theme-sm",
      },
      /**
       * Whether something round leads the badge, and whether something
       * pressable ends it.
       *
       * Both are internal axes rather than props a caller sets: they are
       * derived from `media` and `onRemove` below, and they exist because the
       * inline padding is not a property of the size alone. A 24px avatar with
       * ten pixels of padding beside it reads as a mistake, and so does a
       * remove control held that far off the edge — the source this was ported
       * from reached for `pl-1 pr-2.5` at the call site for exactly this, which
       * is a component saying it wants a slot.
       */
      media: { true: "gap-1.5", false: "" },
      removable: { true: "", false: "" },
    },
    compoundVariants: [
      { variant: "subtle", tone: "neutral", class: "bg-surface-sunken text-foreground-muted" },
      { variant: "subtle", tone: "info", class: "bg-info-subtle text-info-strong" },
      { variant: "subtle", tone: "progress", class: "bg-primary-subtle text-primary-strong" },
      { variant: "subtle", tone: "success", class: "bg-success-subtle text-success-strong" },
      { variant: "subtle", tone: "warning", class: "bg-warning-subtle text-warning-strong" },
      { variant: "subtle", tone: "danger", class: "bg-danger-subtle text-danger-strong" },

      { variant: "solid", tone: "neutral", class: "bg-foreground text-background" },
      { variant: "solid", tone: "info", class: "bg-info text-on-info" },
      { variant: "solid", tone: "progress", class: "bg-primary text-on-primary" },
      { variant: "solid", tone: "success", class: "bg-success text-on-success" },
      { variant: "solid", tone: "warning", class: "bg-warning text-on-warning" },
      { variant: "solid", tone: "danger", class: "bg-danger text-on-danger" },

      { variant: "outline", tone: "neutral", class: "border-border-strong text-foreground-muted" },
      { variant: "outline", tone: "info", class: "border-info text-info-strong" },
      { variant: "outline", tone: "progress", class: "border-primary text-primary-strong" },
      { variant: "outline", tone: "success", class: "border-success text-success-strong" },
      { variant: "outline", tone: "warning", class: "border-warning text-warning-strong" },
      { variant: "outline", tone: "danger", class: "border-danger text-danger-strong" },

      // The inline paddings, per size, and what the two slots do to them.
      { size: "sm", media: false, class: "ps-2" },
      { size: "sm", media: true, class: "ps-1" },
      { size: "md", media: false, class: "ps-2.5" },
      { size: "md", media: true, class: "ps-1" },
      { size: "sm", removable: false, class: "pe-2" },
      { size: "sm", removable: true, class: "pe-1" },
      { size: "md", removable: false, class: "pe-2.5" },
      { size: "md", removable: true, class: "pe-1" },
    ],
    defaultVariants: {
      variant: "subtle",
      tone: "neutral",
      size: "md",
      media: false,
      removable: false,
    },
  },
);

/**
 * The remove control and the label that names it, as one shape.
 *
 * `Avatar` strikes the same bargain for `status`/`statusLabel` and the reason
 * is the same one: an icon-only control with no accessible name is a control
 * that does not exist for anybody who cannot see it, and the base has no word
 * for "remove" of its own — `i18n` puts every word a person reads in
 * `messages/*.json`, and only the caller holds a `t`. Making the label
 * optional beside the handler makes forgetting it a review comment nobody
 * makes; making it part of the same union makes it a type error.
 *
 * The source this came from built the name as `` `Remove ${label} filter` ``,
 * in English, at the call site — which is the right *sentence* and the wrong
 * place for it.
 */
type BadgeRemoval =
  | {
      onRemove?: never;
      removeLabel?: never;
      removeDisabled?: never;
      removeRef?: never;
    }
  | {
      /** Called when the remove control is pressed. Removing is the caller's. */
      onRemove: () => void;
      /** What the control is called. Already translated, and names what goes. */
      removeLabel: string;
      /** The chip stays, and saying so is not the same as not offering it. */
      removeDisabled?: boolean;
      /**
       * The remove control itself, for the focus rescue the caller owns.
       *
       * Pressing it unmounts it, and the browser drops focus on `<body>`
       * during the commit — found by walking `/catalog/Badge` with a keyboard
       * and nothing else. Which control should take over is a question only
       * the list can answer (the next chip? the one before? *clear all*?), so
       * this hands over the element rather than guessing; `MediaField` and
       * `Pagination` already spend it the same way, deciding at click time and
       * applying once the new order has landed.
       */
      removeRef?: React.Ref<HTMLButtonElement>;
    };

export type BadgeProps = Omit<React.ComponentPropsWithoutRef<"span">, "color"> &
  Omit<VariantProps<typeof badgeVariants>, "media" | "removable"> &
  BadgeRemoval & {
    /**
     * Something round and taller than the text, hugging the leading edge — an
     * `Avatar`, a `Spinner`, a status dot.
     *
     * Separate from `startIcon` because the two want different padding and
     * different neighbours: a glyph sits in the text's flow at the size of the
     * text, and this sets the badge's height. Mirrored with the writing
     * direction, like everything else in the flow.
     */
    media?: React.ReactNode;
    /** Rendered before the content, mirrored with the writing direction. */
    startIcon?: React.ReactNode;
    /** Rendered after the content, before any remove control. */
    endIcon?: React.ReactNode;
    /** The word or the number. Already translated — the base supplies none. */
    children: React.ReactNode;
  };

/**
 * A small label carrying a count or a word.
 *
 * **The tone is decoration, and that is the contract.** `a11y-rtl` forbids
 * signalling state by colour alone, and a badge cannot draw a glyph its way
 * out of that the way `StatusChip` does: half of what a badge holds is a
 * number, and a cross beside "3" on a notification bell says something untrue.
 * So the tone defaults to `neutral` — colour is never load-bearing unless a
 * caller makes it so — and anything that *is* a state belongs in `StatusChip`,
 * which requires its tone, draws a distinct shape per tone, and shares this
 * component's vocabulary so the two can never disagree.
 *
 * **The label truncates rather than growing past its container**, which is a
 * change made to the component as it stood. A badge holding a status word
 * is as wide as the word and nothing here touches it; a badge holding a
 * *value* — a search term somebody typed, a record identifier — is as wide as
 * the value, and `whitespace-nowrap` with no cap on it is the shape that takes
 * the page's horizontal scroll with it. That is the cause `responsive` names
 * for every sideways scroll in this repo, and the filter chip these blocks are
 * about is precisely the case that hits it.
 *
 * `max-w-full` on its own does **not** do that, and finding out took a
 * measurement rather than a reading: a flex item's `min-width` computes to
 * `auto`, which resolves to its content-based minimum and *outranks*
 * `max-width`. Measured on `/catalog/Badge` before `min-w-0` was added — a
 * 379px chip inside a 349px cell, spilling 30px, with `max-width: 100%` in the
 * computed style the whole time. So the pair is the guarantee and neither half
 * is.
 *
 * And it is only a guarantee about **this** box. A badge whose parent is
 * itself a flex item missing `min-w-0` is handed a container already wider
 * than the page, and 100% of too wide is too wide — which is what the
 * catalogue's own preview frame does, and why the cell has to say so too.
 */
export const Badge = React.forwardRef<HTMLSpanElement, BadgeProps>(function Badge(
  {
    variant,
    tone,
    size,
    media,
    startIcon,
    endIcon,
    onRemove,
    removeLabel,
    removeDisabled,
    removeRef,
    children,
    className,
    ...props
  },
  ref,
) {
  return (
    <span
      ref={ref}
      {...props}
      className={cn(
        badgeVariants({
          variant,
          tone,
          size,
          media: Boolean(media),
          removable: Boolean(onRemove),
        }),
        className,
      )}
    >
      {media ? <span className="flex shrink-0 items-center">{media}</span> : null}
      {startIcon}
      {/* The label is its own box so it can be the thing that gives way: a flex
          item will not shrink below its content without `min-w-0`, and
          `text-overflow` needs a box of its own to bite on — the root is the
          flex container, and its text children are anonymous items no
          declaration can reach.

          `dir="auto"` because the moment it truncates, the *end* it truncates
          at is the logical one. Measured on `/catalog/Badge` under `fa`: a
          record identifier came out as `…b2e1d84c07b3a95f2610de44887c1e5a30`,
          the ellipsis at the start, the six characters that distinguish one
          record from another thrown away and the tail — which every id shares
          — kept. First-strong per value rather than `dir="ltr"`, because a
          Persian label would then lose the wrong end instead. */}
      <span dir="auto" className="min-w-0 truncate">
        {children}
      </span>
      {endIcon}
      {onRemove ? (
        // The union above makes the label required beside the handler; the
        // assertion is only because destructuring the two apart is what loses
        // the correlation the type carries.
        <BadgeRemove
          ref={removeRef}
          label={removeLabel!}
          disabled={removeDisabled}
          onRemove={onRemove}
        />
      ) : null}
    </span>
  );
});

/**
 * The remove control, and why it is a separate component rather than a branch.
 *
 * It reads a media query, and a hook cannot be conditional — written inline,
 * every badge in a four-thousand-row table would subscribe to
 * `(pointer: coarse)` in order to answer a question only the removable ones
 * ask. Mounted only when there is something to remove, the subscription is
 * per chip.
 */
const BadgeRemove = React.forwardRef<
  HTMLButtonElement,
  { label: string; disabled?: boolean; onRemove: () => void }
>(function BadgeRemove({ label, disabled, onRemove }, ref) {
  /**
   * `Checkbox`'s answer rather than `Slider`'s, and the difference is what a
   * stray tap costs.
   *
   * The slider pushes its neighbours away with padding because a stray tap
   * there sets a value; the checkbox reaches *over* them because a stray tap
   * only focuses the wrong box. A stray tap here removes something, which
   * sounds like the slider's case and is not: what has to stay 44px apart is
   * two chips' *remove controls*, and a chip is wider than its control by the
   * whole of its label. The expander reaches over the neighbouring chip's
   * label, which is not a target.
   *
   * Growing the badge instead was the alternative and it is worse: it would
   * change the drawn height of every removable chip on every touch laptop,
   * which is a layout decision taken on behalf of a pointer.
   */
  const coarse = useMediaQuery("(pointer: coarse)");
  const slop = hitSlop(BADGE_REMOVE_CONTROL_SIZE);

  return (
    <button
      ref={ref}
      type="button"
      onClick={onRemove}
      disabled={disabled}
      aria-label={label}
      className={cn(
        "rounded-control relative flex size-4 shrink-0 items-center justify-center",
        "hover:bg-foreground/10 transition-colors",
        "focus-visible:outline-ring focus-visible:outline-2 focus-visible:outline-offset-1",
        "disabled:pointer-events-none disabled:opacity-50",
      )}
    >
      <X className="size-3" aria-hidden />
      {/* An invisible extension of the button's own hit area, inside the
          button, so a tap on it is a tap on the button and there is no second
          handler to keep in step. Logical insets in a style object because
          these are pixels from a calculation and there is no utility scale for
          them; `checkbox.tsx` positions its own the same way. */}
      {coarse && slop > 0 ? (
        <span
          aria-hidden="true"
          className="absolute"
          style={{ insetInline: -slop, insetBlock: -slop }}
        />
      ) : null}
    </button>
  );
});
