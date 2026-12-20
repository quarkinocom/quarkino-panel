"use client";

import * as ScrollAreaPrimitive from "@radix-ui/react-scroll-area";
import * as React from "react";

import { scrollRegion } from "@/components/ui/scroll-region";
import { useScrollOverflow } from "@/hooks/useScrollOverflow";
import { cn } from "@/lib/cn";
import { useNonce } from "@/lib/security/nonce";

/**
 * A scrolling region with a scrollbar the design system can reach.
 *
 * Not the default. A plain `overflow-y-auto` with the `custom-scrollbar`
 * utility is lighter and enough for most panels, and native scrolling is
 * always the safest scrolling. Reach for this where the scrollbar is part of
 * the composition and must look identical on every platform — a floating panel
 *, a docked log view — or where the region needs to scroll horizontally
 * and vertically with matching bars.
 *
 * What it does not change: the viewport is a real scroll container, so the
 * wheel, trackpad, touch drag and the browser's own keyboard scrolling all
 * still work. Radix hides the native bar and draws its own on top; it does not
 * reimplement scrolling.
 */
export const ScrollArea = React.forwardRef<
  React.ComponentRef<typeof ScrollAreaPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof ScrollAreaPrimitive.Root> & {
    orientation?: "vertical" | "horizontal" | "both";
    /**
     * Draw a rule on whichever edge has content behind it.
     *
     * A scrollbar says *how much* there is; it does not say *there is more,
     * right here*, and at the top of a log or the first row of a table that is
     * the question. `SheetBody` has answered it and this is the same
     * answer from the same module — a boundary that looked different depending
     * on which component you were inside would be the defect `menu-parts.tsx`
     * exists to prevent, one component along.
     *
     * Off by default: most scrolling regions are a list in a box that already
     * has a border, and a second line inside the first is noise.
     *
     * Deliberately **not** a fade. A source block masked the viewport's
     * first and last 20px, which fades the content rather than marking the
     * boundary — unreadable text in the one place a reader is most likely to
     * be looking — and a mask cannot know whether anything is hidden, so a
     * region whose content fits is faded at both ends for nothing.
     */
    edges?: boolean;
    /**
     * What is being scrolled — the region's name, and required. The
     * viewport is a tab stop, and a stop with no name is a `<div>` a screen
     * reader lands on and says nothing about. `scroll-region.ts` has why.
     */
    label: string;
    /** Anything else for the viewport. */
    viewportProps?: React.ComponentPropsWithoutRef<typeof ScrollAreaPrimitive.Viewport>;
  }
>(function ScrollArea(
  {
    className,
    children,
    orientation = "vertical",
    type = "auto",
    edges = false,
    label,
    viewportProps,
    ...props
  },
  ref,
) {
  const viewport = React.useRef<HTMLDivElement | null>(null);
  const nonce = useNonce();
  const { overflow, measure } = useScrollOverflow(viewport, edges);

  return (
    <ScrollAreaPrimitive.Root
      ref={ref}
      // `auto`, not Radix's `hover` default. On hover the scrollbar does not
      // exist in the DOM until a pointer arrives, so a keyboard or touch user
      // gets no sign that there is more content below — the affordance is
      // there only for the people who least need it.
      type={type}
      {...props}
      className={cn(
        "relative overflow-hidden",
        // On the root rather than the viewport: the viewport is the scrolling
        // box, and a border on it would sit inside the scrollbar's gutter
        // instead of framing the region. `border-strong` for `SheetFooter`'s
        // measured reason — the plain token on `surface` is 1.08:1 in dark,
        // which is not a line, it is nothing.
        overflow.before && "border-border-strong border-t",
        overflow.after && "border-border-strong border-b",
        className,
      )}
    >
      <ScrollAreaPrimitive.Viewport
        // A tab stop so the region is reachable and can be scrolled with the
        // arrow keys and Page Up/Down. Browsers disagree on whether a scroll
        // container is focusable by default, and a pane a keyboard user cannot
        // reach the bottom of fails WCAG 2.1.1 whichever browser they picked.
        // And a role and a name, so the stop says what it is.
        {...scrollRegion(label)}
        // Radix writes a `<style>` beside the viewport to hide the native
        // scrollbar, and the content security policy refuses one without the
        // response's nonce.
        nonce={nonce}
        {...viewportProps}
        ref={(node) => {
          viewport.current = node;
        }}
        onScroll={(event) => {
          measure();
          viewportProps?.onScroll?.(event);
        }}
        className={cn(
          "focus-visible:outline-ring h-full w-full rounded-[inherit] focus-visible:outline-2 focus-visible:outline-offset-2",
          viewportProps?.className,
        )}
      >
        {children}
      </ScrollAreaPrimitive.Viewport>
      {orientation !== "horizontal" && <ScrollBar orientation="vertical" />}
      {orientation !== "vertical" && <ScrollBar orientation="horizontal" />}
      <ScrollAreaPrimitive.Corner />
    </ScrollAreaPrimitive.Root>
  );
});

export const ScrollBar = React.forwardRef<
  React.ComponentRef<typeof ScrollAreaPrimitive.ScrollAreaScrollbar>,
  React.ComponentPropsWithoutRef<typeof ScrollAreaPrimitive.ScrollAreaScrollbar>
>(function ScrollBar({ className, orientation = "vertical", ...props }, ref) {
  return (
    <ScrollAreaPrimitive.ScrollAreaScrollbar
      ref={ref}
      orientation={orientation}
      {...props}
      className={cn(
        "flex touch-none p-0.5 transition-colors select-none",
        orientation === "vertical" && "h-full w-2.5",
        orientation === "horizontal" && "h-2.5 w-full flex-col",
        className,
      )}
    >
      <ScrollAreaPrimitive.ScrollAreaThumb className="bg-border-strong relative flex-1 rounded-full" />
    </ScrollAreaPrimitive.ScrollAreaScrollbar>
  );
});
