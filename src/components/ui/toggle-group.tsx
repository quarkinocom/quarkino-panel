"use client";

import * as ToggleGroupPrimitive from "@radix-ui/react-toggle-group";
import { cva, type VariantProps } from "class-variance-authority";
import * as React from "react";

import { useIndicatorBox } from "@/components/ui/sliding-indicator";
import { cn } from "@/lib/cn";

/**
 * A set of toggles that belong together — one choice or several.
 *
 * `Toggle` is one button that stays pressed. This is the case where pressing
 * one says something about its neighbours: a view switcher, a weekday picker,
 * a severity filter. Radix owns the part that is easy to get wrong, and what
 * it actually does was read out of the rendered DOM rather than assumed:
 *
 * - `type="single"` is a `radiogroup` whose items are `radio` and carry
 *   `aria-checked`.
 * - `type="multiple"` is a `toolbar` whose items stay buttons and carry
 *   `aria-pressed`.
 * - **Both roam.** The group is one tab stop and the arrow keys move inside
 *   it; every item is `tabindex="-1"`. It is tempting to write that only the
 *   radio group behaves that way, because that is what the ARIA pattern says
 *   about radios and nothing forces a toolbar to roam — but Radix gives both
 *   the same roving focus, and a group of nine weekday buttons that each took
 *   a tab stop would be the thing that claim would let through.
 *
 * Which is why the pressed styling below keys off `data-[state=on]` and never
 * `aria-pressed:`. Only one of the two types has that attribute; both have
 * `data-state`. Styling the ARIA attribute would work until someone flipped
 * `type`, and then it would silently stop.
 */

/* ---- Group ----------------------------------------------------------- */

export const toggleGroupVariants = cva("relative inline-flex", {
  variants: {
    variant: {
      /** Nothing draws the group; the items are simply near each other. */
      plain: "gap-2",
      /** One control, sunk into the page, holding its items in a tray. */
      segmented: "gap-0.5 rounded-panel border border-border bg-surface-sunken p-0.5",
      /** A raised tray of round pills, sitting on the page rather than in it. */
      pill: "gap-2 rounded-surface border border-border bg-surface p-1.5",
    },
    orientation: {
      horizontal: "flex-row items-center",
      vertical: "flex-col items-stretch",
    },
  },
  /**
   * A segmented control's segments are one width, the widest label's, whether
   * or not the caller gives the group a width. `flex-1` on the items only
   * equalised a group somebody had stretched: at its own width the tray was
   * the sum of the labels, and measured in the catalogue `Grid` drew 61.1px
   * beside `List` at 56.1. A grid of `1fr` tracks sizes every track to the
   * largest item's content, which is the rule itself rather than an
   * approximation of it.
   */
  compoundVariants: [
    {
      variant: "segmented",
      orientation: "horizontal",
      class: "inline-grid grid-flow-col auto-cols-fr",
    },
    {
      variant: "segmented",
      orientation: "vertical",
      class: "inline-grid grid-flow-row auto-rows-fr",
    },
  ],
  defaultVariants: { variant: "plain", orientation: "horizontal" },
});

/**
 * Carries the group's variant, size and emphasis to the items.
 *
 * An item is not free to disagree: a segmented control with one pill in it is
 * two components pretending to be one. The item may still override through
 * `className`, which is the escape hatch every component here has, but it has
 * to say so.
 */
const ToggleGroupContext = React.createContext<{
  variant: NonNullable<VariantProps<typeof toggleGroupVariants>["variant"]>;
  size: NonNullable<VariantProps<typeof toggleGroupItemVariants>["size"]>;
  emphasis: NonNullable<VariantProps<typeof toggleGroupItemVariants>["emphasis"]>;
  tone: NonNullable<VariantProps<typeof toggleGroupItemVariants>["tone"]>;
  /**
   * Whether an indicator is on screen *right now* — not whether `slide` was
   * asked for. An item stops painting its own pressed background only once
   * something else is painting it, so the server's HTML and the first frame
   * still show the chosen item as chosen.
   */
  sliding: boolean;
}>({ variant: "plain", size: "md", emphasis: "tint", tone: "neutral", sliding: false });

/* ---- The sliding indicator ------------------------------------------- */

/**
 * The pressed surface, drawn once for the group instead of by each item.
 *
 * The same twelve pairs as the item's, without the `data-[state=on]:` prefix,
 * because this element is only ever rendered over the item that is on. They are
 * written out twice rather than derived: Tailwind reads class names out of the
 * source as literal text, so a string this file assembles at runtime produces
 * no CSS at all.
 */
const toggleGroupIndicatorVariants = cva("pointer-events-none absolute", {
  variants: {
    // `pill` keeps `rounded-full` where every other control lost it, and the
    // difference is that here the shape is the *caller's* declaration: a
    // variant named `pill` is somebody asking for a capsule by name, not a
    // default nobody chose. That is the only form the exemption takes on
    // something a person operates.
    variant: { plain: "rounded-control", segmented: "rounded-control", pill: "rounded-full" },
    tone: { neutral: "", primary: "", info: "", success: "", warning: "", danger: "" },
    emphasis: { tint: "", solid: "" },
  },
  compoundVariants: [
    { tone: "neutral", emphasis: "tint", class: "bg-surface-raised" },
    { tone: "primary", emphasis: "tint", class: "bg-primary-subtle" },
    { tone: "info", emphasis: "tint", class: "bg-info-subtle" },
    { tone: "success", emphasis: "tint", class: "bg-success-subtle" },
    { tone: "warning", emphasis: "tint", class: "bg-warning-subtle" },
    { tone: "danger", emphasis: "tint", class: "bg-danger-subtle" },
    { tone: "neutral", emphasis: "solid", class: "bg-foreground" },
    { tone: "primary", emphasis: "solid", class: "bg-primary" },
    { tone: "info", emphasis: "solid", class: "bg-info" },
    { tone: "success", emphasis: "solid", class: "bg-success" },
    { tone: "warning", emphasis: "solid", class: "bg-warning" },
    { tone: "danger", emphasis: "solid", class: "bg-danger" },
  ],
  defaultVariants: { variant: "plain", tone: "neutral", emphasis: "tint" },
});

export type ToggleGroupProps = React.ComponentPropsWithoutRef<typeof ToggleGroupPrimitive.Root> &
  VariantProps<typeof toggleGroupVariants> & {
    /** Height and padding of every item in the group. */
    size?: NonNullable<VariantProps<typeof toggleGroupItemVariants>["size"]>;
    /**
     * How loudly the chosen item is marked. `tint` keeps it part of the group;
     * `solid` fills it, for a switch between mutually exclusive views where
     * the answer should be readable at a glance across the page.
     */
    emphasis?: NonNullable<VariantProps<typeof toggleGroupItemVariants>["emphasis"]>;
    /** The tone the indicator takes, and the default an item inherits. */
    tone?: NonNullable<VariantProps<typeof toggleGroupItemVariants>["tone"]>;
    /**
     * Draw the chosen item's background once for the group and move it, rather
     * than letting each item paint its own.
     *
     * Only honoured for `type="single"`, because a group where two items are on
     * has two places for one pill to be. It is also the only arrangement where
     * the movement means anything: the pill travelling from one item to the
     * next *is* the statement that choosing the second unchose the first.
     *
     * With mixed per-item tones this is incoherent by construction — one
     * surface cannot be two colours — so the indicator takes the group's tone
     * and an item that overrides its own will not be followed.
     */
    slide?: boolean;
  };

export const ToggleGroup = React.forwardRef<
  React.ComponentRef<typeof ToggleGroupPrimitive.Root>,
  ToggleGroupProps
>(function ToggleGroup(
  { className, variant, size, emphasis, tone, slide, orientation, children, ...props },
  ref,
) {
  const resolvedVariant = variant ?? "plain";
  const resolvedSize = size ?? "md";
  const resolvedEmphasis = emphasis ?? "tint";
  const resolvedTone = tone ?? "neutral";

  const { ref: groupRef, box } = useIndicatorBox(
    slide === true && props.type === "single",
    '[data-state="on"]',
  );

  // Radix wants the ref and so does the measurement, so the caller's is passed
  // on and a second one is kept here.
  const mergedRef = React.useCallback(
    (node: HTMLDivElement | null) => {
      groupRef.current = node;
      if (typeof ref === "function") ref(node);
      else if (ref) ref.current = node;
    },
    [ref, groupRef],
  );

  return (
    <ToggleGroupContext.Provider
      value={React.useMemo(
        () => ({
          variant: resolvedVariant,
          size: resolvedSize,
          emphasis: resolvedEmphasis,
          tone: resolvedTone,
          sliding: box !== null,
        }),
        [resolvedVariant, resolvedSize, resolvedEmphasis, resolvedTone, box],
      )}
    >
      <ToggleGroupPrimitive.Root
        ref={mergedRef}
        orientation={orientation ?? undefined}
        {...props}
        className={cn(toggleGroupVariants({ variant: resolvedVariant, orientation }), className)}
      >
        {box ? (
          <span
            aria-hidden="true"
            className={cn(
              toggleGroupIndicatorVariants({
                variant: resolvedVariant,
                tone: resolvedTone,
                emphasis: resolvedEmphasis,
              }),
              // `transition-all` rather than the four properties that actually
              // move, because naming them is an arbitrary value and
              // `no-literals` refuses one — correctly. The alternative was an
              // `@utility` in `globals.css` plus a line in `cn.ts` to teach
              // tailwind-merge the name, which is real machinery to buy nothing:
              // the only other animatable property this element has is its own
              // background, and a tone that changes smoothly is not a defect.
              "transition-all duration-200 ease-out",
            )}
            // Logical properties in a style object, because these are numbers
            // measured per render and there is no utility scale for them.
            style={{
              insetInlineStart: box.inlineStart,
              insetBlockStart: box.blockStart,
              inlineSize: box.inlineSize,
              blockSize: box.blockSize,
            }}
          />
        ) : null}
        {/* First child, so every item paints over it without a z-index: two
            positioned siblings stack in DOM order. A layer that needs no number
            does not belong on the scale in `globals.css`. */}
        {children}
      </ToggleGroupPrimitive.Root>
    </ToggleGroupContext.Provider>
  );
});

/* ---- Item ------------------------------------------------------------ */

/**
 * Two axes, because they answer two different questions.
 *
 * `tone` is *which* colour the item takes once it is on — the semantic roles,
 * so a fork re-brands them by editing the token block and nothing here.
 * `emphasis` is *how much*: a tint that leaves the item reading as part of the
 * group, or a solid fill that reads as the one thing chosen.
 *
 * Off, every item looks the same whichever tone it carries. A row where each
 * button is already coloured tells the operator nothing about what they chose.
 *
 * Every hover style is scoped to `data-[state=off]`. The base hover lightens
 * the text and the variant hover paints a background, and both would land on
 * top of a solid fill — dark text on a dark pill the moment a pointer crossed
 * the item that was already selected.
 */
export const toggleGroupItemVariants = cva(
  [
    "group relative inline-flex shrink-0 items-center justify-center",
    "font-medium whitespace-nowrap transition-colors",
    "text-foreground-muted data-[state=off]:hover:text-foreground",
    "focus-visible:outline-ring focus-visible:z-raised focus-visible:outline-2 focus-visible:outline-offset-2",
    "disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50",
  ],
  {
    variants: {
      variant: {
        plain: "rounded-control data-[state=off]:hover:bg-surface-raised",
        segmented: "rounded-control data-[state=off]:hover:bg-surface",
        pill: "rounded-full data-[state=off]:hover:bg-surface-raised",
      },
      size: {
        sm: "h-9 gap-1.5 px-2.5 text-theme-xs",
        md: "h-11 gap-2 px-3.5 text-theme-sm",
      },
      /**
       * Deliberately empty: the pressed colour is a fact about the tone *and*
       * the emphasis together, so all twelve pairs are spelled out below
       * rather than left to a class-merge to resolve. `cn()` would in fact
       * resolve them — but a primitive whose colours depend on the order two
       * strings were concatenated in is one refactor away from being wrong.
       */
      tone: {
        neutral: "",
        primary: "",
        info: "",
        success: "",
        warning: "",
        danger: "",
      },
      emphasis: { tint: "", solid: "" },
    },
    compoundVariants: [
      /* Tint — the item stays part of the group. `-strong` for the text,
         because a status colour designed as a fill does not clear AA as text
         on its own tint; that is measured in `status-chip.tsx`. */
      {
        tone: "neutral",
        emphasis: "tint",
        class: "data-[state=on]:bg-surface-raised data-[state=on]:text-foreground",
      },
      {
        tone: "primary",
        emphasis: "tint",
        class: "data-[state=on]:bg-primary-subtle data-[state=on]:text-primary-strong",
      },
      {
        tone: "info",
        emphasis: "tint",
        class: "data-[state=on]:bg-info-subtle data-[state=on]:text-info-strong",
      },
      {
        tone: "success",
        emphasis: "tint",
        class: "data-[state=on]:bg-success-subtle data-[state=on]:text-success-strong",
      },
      {
        tone: "warning",
        emphasis: "tint",
        class: "data-[state=on]:bg-warning-subtle data-[state=on]:text-warning-strong",
      },
      {
        tone: "danger",
        emphasis: "tint",
        class: "data-[state=on]:bg-danger-subtle data-[state=on]:text-danger-strong",
      },

      /* Solid — the item reads as the one thing chosen. Every pair is a
         colour and the token named for what goes *on* it, which is the whole
         reason `--color-on-*` exists. Neutral has no `on-` token because it is
         not a status: it inverts, and inverting is what `background` on
         `foreground` already means in both themes. */
      {
        tone: "neutral",
        emphasis: "solid",
        class: "data-[state=on]:bg-foreground data-[state=on]:text-background",
      },
      {
        tone: "primary",
        emphasis: "solid",
        class: "data-[state=on]:bg-primary data-[state=on]:text-on-primary",
      },
      {
        tone: "info",
        emphasis: "solid",
        class: "data-[state=on]:bg-info data-[state=on]:text-on-info",
      },
      {
        tone: "success",
        emphasis: "solid",
        class: "data-[state=on]:bg-success data-[state=on]:text-on-success",
      },
      {
        tone: "warning",
        emphasis: "solid",
        class: "data-[state=on]:bg-warning data-[state=on]:text-on-warning",
      },
      {
        tone: "danger",
        emphasis: "solid",
        class: "data-[state=on]:bg-danger data-[state=on]:text-on-danger",
      },
    ],
    defaultVariants: { variant: "plain", size: "md", tone: "neutral", emphasis: "tint" },
  },
);

export type ToggleGroupItemProps = React.ComponentPropsWithoutRef<
  typeof ToggleGroupPrimitive.Item
> &
  Pick<VariantProps<typeof toggleGroupItemVariants>, "tone"> & {
    /** Glyph before the label. It pops once when the item turns on. */
    icon?: React.ReactNode;
    /**
     * Keep the label out of the way until the item is hovered, focused or on.
     *
     * The icon alone is the resting state; the word arrives when someone
     * reaches for it. Only for an item that *has* an `icon` — hiding the label
     * of an item with no glyph leaves a blank button.
     */
    revealLabel?: boolean;
  };

/**
 * `group-focus-visible`, and that is not decoration.
 *
 * A label that appears on hover alone is a label a keyboard user never sees:
 * they arrive on the control by Tab or arrow, no pointer is anywhere near it,
 * and the button reads as a bare glyph. The text stays in the accessibility
 * tree either way — it is clipped, not hidden — so a screen reader was always
 * fine; this is for the sighted operator driving from the keyboard.
 */
const revealLabelClass = [
  "max-w-0 overflow-hidden opacity-0",
  "transition-all duration-300 ease-in-out",
  "group-hover:ms-2 group-hover:max-w-32 group-hover:opacity-100",
  "group-focus-visible:ms-2 group-focus-visible:max-w-32 group-focus-visible:opacity-100",
  "group-data-[state=on]:ms-2 group-data-[state=on]:max-w-32 group-data-[state=on]:opacity-100",
].join(" ");

export const ToggleGroupItem = React.forwardRef<
  React.ComponentRef<typeof ToggleGroupPrimitive.Item>,
  ToggleGroupItemProps
>(function ToggleGroupItem({ className, tone, icon, revealLabel, children, ...props }, ref) {
  const group = React.useContext(ToggleGroupContext);
  const { variant, size, emphasis, sliding } = group;
  return (
    <ToggleGroupPrimitive.Item
      ref={ref}
      {...props}
      className={cn(
        toggleGroupItemVariants({ variant, size, tone: tone ?? group.tone, emphasis }),
        // Deliberately last and deliberately a merge: the pressed background is
        // spelled out per tone above, and this is the one place that overrides
        // all twelve at once. `cn()` drops the earlier `bg-*` of the same
        // modifier, which is exactly the job it is here to do.
        sliding && "data-[state=on]:bg-transparent",
        className,
      )}
    >
      {icon ? (
        <span
          aria-hidden="true"
          className="group-data-[state=on]:animate-toggle-pop flex shrink-0 items-center"
        >
          {icon}
        </span>
      ) : null}
      {children != null ? (
        <span className={revealLabel && icon ? revealLabelClass : undefined}>{children}</span>
      ) : null}
    </ToggleGroupPrimitive.Item>
  );
});
