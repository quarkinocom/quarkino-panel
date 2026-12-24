"use client";

import { Slot } from "@radix-ui/react-slot";
import * as React from "react";

import { AspectRatio, type AspectRatioProps } from "@/components/ui/aspect-ratio";
import {
  cardHeadingTag,
  cardSemantics,
  type CardHeadingLevel,
  type CardTone,
} from "@/components/ui/card-semantics";
import { HeadingLevelProvider, useHeadingLevel } from "@/components/ui/heading-level";
import { cn } from "@/lib/cn";

export type { CardTone, CardHeadingLevel };

/**
 * The grounds, on `Alert`'s convention rather than a second one.
 *
 * A card and an alert sitting beside each other in the same tone must be the
 * same colour, so the border opacity and the `-subtle` fill are copied
 * deliberately. What differs is only that `neutral` exists here: an alert is
 * always *about* something, and a card is usually about nothing in particular.
 */
const TONE_CLASSES: Record<CardTone, string> = {
  neutral: "border-border bg-surface",
  success: "border-success/30 bg-success-subtle",
  warning: "border-warning/30 bg-warning-subtle",
  danger: "border-danger/30 bg-danger-subtle",
  info: "border-info/30 bg-info-subtle",
};

export interface CardProps extends React.ComponentPropsWithoutRef<"div"> {
  /** Which ground it sits on. `neutral` is the panel's own surface. */
  tone?: CardTone;
  /**
   * The whole card is one target.
   *
   * Put a `CardTarget` in the title — this adds the affordance and nothing
   * else, because a surface cannot be a control.
   */
  interactive?: boolean;
  /** Only meaningful with `interactive`. The target still needs its own `disabled`. */
  disabled?: boolean;
  /**
   * Render the child instead of a `div`, merging these props onto it.
   *
   * For an `<a>` that is the whole card, and nothing else: a link may hold a
   * heading, a `<button>` may not. A card that is a button is a
   * `CardTarget`.
   */
  asChild?: boolean;
}

/**
 * A bounded surface that groups one subject's content and the actions on it.
 *
 * Three things about it are decisions rather than defaults, and each one came
 * from a source that did the opposite.
 *
 * **It has no inline padding and it does not clip.** Both exist so a picture
 * can run to the edges, and the obvious way to get that — `overflow-hidden` on
 * the card, which eight of the nineteen ported sources do — is a defect here.
 * `overflow: hidden` establishes a scroll container, and this repo has two
 * things that stick inside cards: `DataTable`'s virtualised header
 * (`sticky top-0`) and `TableScroll`'s pinned identifying column
 * (`sticky start-0`). Both would stick to a box that never scrolls. So the
 * block padding lives here, the inline padding lives on the slots, and
 * `CardMedia` clips itself.
 *
 * **The title is a heading, not a landmark.** `card-semantics.ts` carries the
 * argument in full; the short version is that a page of cards is navigated by
 * heading, and twelve `region` landmarks is a rotor nobody can use.
 *
 * **Interactive means a real control in the title, never `onClick` on the
 * box.** A `<div>` with a click handler is invisible to a keyboard and to a
 * screen reader, which is what every clickable card in the sources was. The
 * control is a `CardTarget` — a `<button>`, or the caller's `<Link>` — inside
 * `CardTitle`, stretched over the whole card, so the card is one target and
 * **its title is still a heading**:
 *
 * ```tsx
 * <Card interactive>
 *   <CardHeader>
 *     <CardTitle>
 *       <CardTarget asChild>
 *         <Link href={href}>{name}</Link>
 *       </CardTarget>
 *     </CardTitle>
 *   </CardHeader>
 *   <CardContent>…</CardContent>
 * </Card>
 * ```
 *
 * It used to be `asChild` with the control as the card, and that put the
 * title inside the control. Inside a `<button>` a heading is not a
 * heading — a button's content is flattened into its name — so a page of
 * clickable cards had no headings to move by, and every `<div>` of the card
 * was a block element where only phrasing is allowed.
 *
 * Nothing else interactive may go inside an interactive card: the target
 * covers it, and a control under a control is unreachable. A card with its own
 * buttons is a static card whose title carries the link.
 */
export const Card = React.forwardRef<HTMLDivElement, CardProps>(function Card(
  { tone = "neutral", interactive = false, disabled = false, asChild = false, className, ...props },
  ref,
) {
  const semantics = cardSemantics({
    interactive,
    disabled,
    asChild,
    ariaLabel: props["aria-label"],
    ariaLabelledBy: props["aria-labelledby"],
  });

  const Component = asChild ? Slot : semantics.element;

  return (
    <Component
      ref={ref}
      aria-disabled={semantics.ariaDisabled}
      data-disabled={interactive && disabled ? "" : undefined}
      {...props}
      className={cn(
        // `flex flex-col` rather than block: it is what lets a slot grow, what
        // makes `gap` the one place block rhythm is decided, and what stops an
        // `<a>` — inline by default — collapsing when `asChild` is used.
        "rounded-surface relative flex flex-col gap-3 border py-4",
        TONE_CLASSES[tone],
        interactive && [
          // The same affordance the catalogue index already uses, so a
          // clickable card and a clickable list row do not look like two
          // different systems. Not while disabled: an edge that answers the
          // pointer is an offer the card will not honour.
          !disabled && "hover:border-border-strong",
          "focus-visible:outline-ring transition-colors focus-visible:outline-2 focus-visible:outline-offset-2",
          // The same ring, drawn when the focus is on the `CardTarget` inside:
          // the target covers the card, so its ring belongs to the card's edge
          // rather than to a title-sized box in the middle of it.
          "has-focus-visible:outline-ring has-focus-visible:outline-2 has-focus-visible:outline-offset-2",
          // A `<button>` centres its text and a `<a>` does not. Without this
          // the same card reads differently depending on which element the
          // caller handed it, which is the one thing `asChild` must not do.
          "text-start",
        ],
        // Disabled is a step down, not a fade — `FormField`'s label settled
        // that (2.32:1 at `opacity-50`). The WCAG exemption for an inactive
        // control follows the element: when the card *is* the control
        // (`asChild`) its text is the control's, but with `CardTarget` the
        // description sits outside the disabled `<button>` and a fade put it
        // at 2.84:1. So the target steps its title down and the card only
        // stops answering the pointer.
        interactive &&
          disabled &&
          (asChild ? "pointer-events-none opacity-60" : "cursor-not-allowed"),
        className,
      )}
    />
  );
});

export interface CardMediaProps extends Omit<AspectRatioProps, "ratio"> {
  /** Defaults to 16:9. Pass the number when only the server knows the shape. */
  ratio?: AspectRatioProps["ratio"];
}

/**
 * The picture at the top of a card, running to its edges.
 *
 * It is `AspectRatio` and not a fixed height, so the space is reserved before
 * the image arrives and nothing on the page moves when it lands — which is the
 * whole reason that component exists, and which every source here got wrong
 * with an `h-40` or an `h-80`.
 *
 * The bleed is negative block margin against the card's `py-4` rather than
 * `overflow-hidden` on the card. `first:` and `last:` are what make it correct
 * at either end without a prop: the media cancels the padding on the side it
 * actually touches, so a card that is nothing but a picture has no stray
 * 16px strip and one with a picture in the middle keeps its rhythm.
 *
 * `rounded-t-surface` is physical and is meant to be. A block-start corner is the
 * block-start corner in both directions — the logical spelling
 * (`rounded-ss` + `rounded-se`) is two classes that compile to the same two
 * corners. `a11y-rtl`'s rule is that an *inline* side mirrors; a block side
 * does not.
 */
export const CardMedia = React.forwardRef<HTMLDivElement, CardMediaProps>(function CardMedia(
  { ratio = "16:9", className, ...props },
  ref,
) {
  return (
    <AspectRatio
      ref={ref}
      ratio={ratio}
      {...props}
      className={cn(
        "first:rounded-t-surface last:rounded-b-surface first:-mt-4 last:-mb-4",
        className,
      )}
    />
  );
});

/**
 * The title, the description, and any control that acts on the card.
 *
 * `items-start` rather than `items-center`: the action is one line and the
 * title may be three in Persian, and centring against a wrapped title puts the
 * button in the middle of a paragraph.
 */
export const CardHeader = React.forwardRef<HTMLDivElement, React.ComponentPropsWithoutRef<"div">>(
  function CardHeader({ className, ...props }, ref) {
    // Wraps, so a description beside the title takes a line of its own under it
    // rather than squeezing the title to nothing on a phone.
    return (
      <div
        ref={ref}
        {...props}
        className={cn("flex flex-wrap items-start gap-x-3 gap-y-1 px-4", className)}
      />
    );
  },
);

export interface CardTitleProps extends React.ComponentPropsWithoutRef<"h3"> {
  /**
   * Which heading this is in the page's outline. Defaults to the level where
   * the card sits (`heading-level.ts`): 2 under a page's `h1`, 3 in a
   * catalogue cell, one deeper inside another card.
   *
   * It matters: a card under a `DetailShell`'s `h1` and one under a section's
   * `h2` are at different depths, and a screen-reader user moving by heading
   * reads the outline as the page's structure. Anything outside 2–6 is clamped
   * rather than emitted — `card-semantics.ts` says why.
   */
  level?: CardHeadingLevel | number;
}

/**
 * What the card is about.
 *
 * `min-w-0` because this sits in a flex row beside `CardAction`, and a flex
 * item's automatic minimum size is its content — without it a long unbroken
 * title pushes the action off the card instead of wrapping. That is the
 * failure `responsive` names as the cause of every sideways page scroll in
 * this repo, and it is one class.
 */
export const CardTitle = React.forwardRef<HTMLHeadingElement, CardTitleProps>(function CardTitle(
  { level, className, ...props },
  ref,
) {
  const here = useHeadingLevel();
  const Heading = cardHeadingTag(level ?? here);

  return (
    <Heading
      ref={ref}
      {...props}
      className={cn("text-theme-sm text-foreground min-w-0 flex-1 font-semibold", className)}
    />
  );
});

export interface CardTargetProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  /** Render the child — a `<Link>` — instead of a `<button>`. */
  asChild?: boolean;
}

/**
 * The control of an interactive card, inside its title.
 *
 * Its `::after` is stretched over the whole card — the card is `relative` and
 * nothing between the two is positioned — so a click anywhere on the card is a
 * click on this, and this is all a keyboard or a screen reader meets: one
 * control, named by the title, with the heading still around it. The ring is
 * the card's (`has-focus-visible` on `Card`), so it is not drawn here.
 *
 * A `<button type="button">` unless `asChild` hands it a link. `disabled` is
 * the caller's to pass, as on any button; `Card disabled` draws the rest.
 */
export const CardTarget = React.forwardRef<HTMLButtonElement, CardTargetProps>(function CardTarget(
  { asChild = false, type, className, ...props },
  ref,
) {
  const Component = asChild ? Slot : "button";
  return (
    <Component
      ref={ref}
      type={asChild ? undefined : (type ?? "button")}
      data-card-target=""
      {...props}
      className={cn(
        "text-start after:absolute after:inset-0 focus-visible:outline-none",
        // The step down a disabled card takes instead of a fade (see `Card`).
        "disabled:text-foreground-muted disabled:cursor-not-allowed",
        className,
      )}
    />
  );
});

/** One line under the title. Never the only place a fact appears. */
export const CardDescription = React.forwardRef<
  HTMLParagraphElement,
  React.ComponentPropsWithoutRef<"p">
>(function CardDescription({ className, ...props }, ref) {
  return (
    <p
      ref={ref}
      {...props}
      // A whole line in a header row: under the title, never beside it.
      className={cn("text-theme-xs text-foreground-muted leading-prose basis-full", className)}
    />
  );
});

/**
 * The control at the header's inline end — a menu, a refresh, a toggle.
 *
 * `ms-auto` and not `justify-between` on the header: the title already takes
 * `flex-1`, and pushing from the end keeps the action in place when there is a
 * description under the title. `shrink-0` so a long title cannot squeeze a
 * button into an ellipse.
 *
 * Put a real control in it. The sources hung a `title` attribute on a bare
 * `<button>` and called that a label; a tooltip on hover is not a name, and on
 * a touch screen it is nothing at all.
 */
export const CardAction = React.forwardRef<HTMLDivElement, React.ComponentPropsWithoutRef<"div">>(
  function CardAction({ className, ...props }, ref) {
    return (
      <div
        ref={ref}
        {...props}
        className={cn("ms-auto flex shrink-0 items-center gap-1", className)}
      />
    );
  },
);

/**
 * The body. Inline padding only — the card owns the block rhythm.
 *
 * A title inside it is one level under the card's own.
 */
export const CardContent = React.forwardRef<HTMLDivElement, React.ComponentPropsWithoutRef<"div">>(
  function CardContent({ className, ...props }, ref) {
    return (
      <HeadingLevelProvider level="nested">
        <div ref={ref} {...props} className={cn("min-w-0 px-4", className)} />
      </HeadingLevelProvider>
    );
  },
);

/**
 * What can be done about it.
 *
 * `flex-wrap` because three buttons whose labels are Persian do not fit on one
 * line at the width a card is on a phone, and a footer that overflows takes
 * the page's horizontal scroll with it.
 */
export const CardFooter = React.forwardRef<HTMLDivElement, React.ComponentPropsWithoutRef<"div">>(
  function CardFooter({ className, ...props }, ref) {
    return (
      <div
        ref={ref}
        {...props}
        className={cn("flex flex-wrap items-center gap-2 px-4", className)}
      />
    );
  },
);
