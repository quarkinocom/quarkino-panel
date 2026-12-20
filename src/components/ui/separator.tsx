"use client";

import * as SeparatorPrimitive from "@radix-ui/react-separator";
import * as React from "react";

import {
  separatorContentClass,
  separatorRevealClass,
  separatorRuleClass,
  separatorSegmentClass,
  separatorSegments,
  type SeparatorAlign,
  type SeparatorOrientation,
  type SeparatorVariant,
} from "@/components/ui/separator-parts";
import { cn } from "@/lib/cn";

export type {
  SeparatorAlign,
  SeparatorOrientation,
  SeparatorVariant,
} from "@/components/ui/separator-parts";

export interface SeparatorProps extends React.ComponentPropsWithoutRef<"div"> {
  /** @default "horizontal" */
  orientation?: SeparatorOrientation;
  /**
   * Whether the rule is drawn only to help the eye.
   *
   * Right almost always: announcing "separator" between every pair of things
   * is noise. Pass false only where the division carries meaning a screen
   * reader user would otherwise miss.
   *
   * It applies to the **bare** rule. With content, the rules either side are
   * always decorative and the content is what gets announced — see the note on
   * `children`.
   */
  decorative?: boolean;
  /** @default "solid" */
  variant?: SeparatorVariant;
  /**
   * Where the content sits along the rule. Ignored without content.
   *
   * @default "center"
   */
  align?: SeparatorAlign;
  /**
   * Draw the rule in from its own centre, once, when it appears.
   *
   * @default false
   */
  reveal?: boolean;
  /**
   * A label, a `Badge`, an icon — whatever names the boundary. Its presence is
   * what turns a rule into a labelled divider; there is no `label` prop and no
   * `icon` prop, because two props that each take one component are a smaller
   * API with more ways to be wrong.
   */
  children?: React.ReactNode;
}

/**
 * A rule between two groups of content, with or without something named in it.
 *
 * **Why content is not inside the separator.** ARIA gives `role="separator"`
 * presentational children when it is not focusable, so a label placed inside
 * the rule is silent for exactly the case that asked for meaning —
 * `decorative={false}`. So a labelled separator is two decorative rules with
 * the content between them, and the content is the announcement. The four
 * labelled source blocks all did this, one call site at a time; here the
 * component does it, so a call site cannot forget.
 *
 * **The bare rule's DOM is unchanged**, deliberately: it is still the Radix
 * root with the caller's `className` on it, so nothing that already uses this
 * moves. The wrapper appears only when there is content to wrap.
 *
 * **All of the motion is CSS**, in `globals.css` with the other keyframes. A
 * JavaScript animation writes inline styles that the one global
 * `prefers-reduced-motion` block cannot reach, which would end that block's
 * guarantee — that no component opts in and none can forget — for every
 * component after it.
 */
export const Separator = React.forwardRef<HTMLDivElement, SeparatorProps>(function Separator(
  {
    className,
    orientation = "horizontal",
    decorative = true,
    variant = "solid",
    align = "center",
    reveal = false,
    children,
    ...props
  },
  ref,
) {
  const ruleClass = cn(
    separatorRuleClass(orientation, variant),
    reveal && separatorRevealClass(orientation),
  );

  if (children === undefined || children === null || children === false) {
    return (
      <SeparatorPrimitive.Root
        ref={ref}
        orientation={orientation}
        decorative={decorative}
        {...props}
        className={cn(ruleClass, className)}
      />
    );
  }

  const { lead, trail } = separatorSegments(align);
  const segment = (
    <SeparatorPrimitive.Root
      orientation={orientation}
      decorative
      className={cn(ruleClass, separatorSegmentClass(orientation))}
    />
  );

  return (
    <div
      ref={ref}
      {...props}
      className={cn(
        "flex items-center gap-3",
        orientation === "horizontal" ? "w-full" : "h-full flex-col",
        className,
      )}
    >
      {lead ? segment : null}
      <span
        className={cn(
          "text-theme-sm text-foreground-muted",
          separatorContentClass(orientation, align),
          // Horizontal: the label gives way and wraps, because a label that
          // refuses to shrink pushes the row wider than the page and
          // `responsive` is flat that the body never scrolls sideways. Vertical:
          // the rules are what give way, and squeezing a line of text on the
          // block axis clips it instead of wrapping it.
          orientation === "horizontal" ? "min-w-0" : "shrink-0",
        )}
      >
        {children}
      </span>
      {trail ? segment : null}
    </div>
  );
});
