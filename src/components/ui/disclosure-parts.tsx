"use client";

import { ChevronDown, Plus } from "lucide-react";
import * as React from "react";

import { cn } from "@/lib/cn";

/**
 * Which way a disclosure marker points while it is shut.
 *
 * `block` is the accordion's answer — down when shut, up when open. It is the
 * safe one, because up and down are the same in every writing direction and so
 * the glyph needs no mirror.
 *
 * `inline` is the tree's — the marker points *along the reading direction*
 * while shut and turns to face down when open. It says "this contains things"
 * where `block` says "there is more below", and it is the right one for a
 * nested list. It costs a mirror, which is exactly what this module exists to
 * stop five call sites from getting wrong one at a time.
 */
export type DisclosureAxis = "block" | "inline";

/**
 * The one disclosure marker.
 *
 * There were **five** before this: `accordion.tsx`, `tree-view.tsx` and
 * `data-table.tsx` each drew their own inline `<svg>` — a 20-viewBox chevron,
 * a 12-viewBox filled triangle and a 16-viewBox chevron — while
 * `dashboard-grid.tsx` and `AppSidebar.tsx` used two different lucide glyphs.
 * Three of the five turned it with React state that existed for no other
 * purpose, and only one of the two `inline` markers mirrored. The geometry
 * column now records all of that in the visual baselines, which is what made
 * the duplication a thing the repo says out loud rather than a thing five files
 * happen to do.
 *
 * **One glyph, two rotations.** Both axes use lucide's `ChevronDown` rather
 * than swapping in a `ChevronRight`, because a rotation is a transform on the
 * same geometry and a swap is a second path set to keep in step. It also makes
 * the transition an actual turn rather than a cut.
 *
 * **It reads `data-state` off an ancestor and takes no props about openness.**
 * Radix publishes `data-state="open" | "closed"` on every disclosure trigger
 * here, so the marker is a pure function of the DOM it is standing in. A
 * `open={isOpen}` prop would be a second source of truth, and it is the one
 * three call sites had.
 */
/**
 * Which glyph, which is a different question from which way it turns.
 *
 * `chevron` is the disclosure everybody draws and the right default: it says
 * *there is more of this*, and it belongs on a section of a page.
 *
 * `plus` says *add this to what is on screen*, and it turns 45° into a cross
 * rather than swapping to a `Minus` — which is what two of the four source
 * blocks did, one glyph crossfading into another. A rotation is a transform on
 * one geometry; a crossfade is two path sets to keep in step, drawn on top of
 * each other, and it reads as a cut rather than a turn. It suits a list whose
 * items are cards rather than sections, where a chevron per card starts to
 * look like four scrollbars.
 */
export type DisclosureKind = "chevron" | "plus";

type MarkerOwnProps =
  // A union rather than two optional props, so `kind="plus"` cannot also be
  // handed an `axis`: a cross has no reading direction, and an axis it silently
  // ignores is an axis somebody will one day expect to work.
  { kind: "plus"; axis?: never } | { kind?: "chevron"; axis?: DisclosureAxis };

export const DisclosureMarker = React.forwardRef<
  SVGSVGElement,
  Omit<React.ComponentPropsWithoutRef<typeof ChevronDown>, "ref"> & MarkerOwnProps
>(function DisclosureMarker({ kind = "chevron", axis = "block", className, ...props }, ref) {
  if (kind === "plus") {
    return (
      <Plus
        ref={ref}
        aria-hidden="true"
        {...props}
        className={cn(
          "size-4 shrink-0 transition-transform duration-200",
          "[[data-state=open]_&]:rotate-45",
          className,
        )}
      />
    );
  }

  return (
    <ChevronDown
      ref={ref}
      aria-hidden="true"
      {...props}
      className={cn(
        "size-4 shrink-0 transition-transform duration-200",
        // Both selectors, because the marker may be a child of the element
        // carrying the state (`Collapsible`, `Accordion`) or a descendant of a
        // row that carries it (`TreeView`, `DataTable`). `_` is a descendant
        // combinator; the `>` form the Accordion used matched only the first.
        axis === "block"
          ? "[[data-state=open]_&]:rotate-180"
          : [
              // Shut: pointing the way the text runs. Down turned a quarter
              // anticlockwise is the physical right, which is `end` in an LTR
              // panel and `start` in an RTL one — so the RTL case turns the
              // other way rather than mirroring, and the animation stays a
              // rotation in both.
              "-rotate-90 rtl:rotate-90",
              // Open: facing the panel it opened, which is down either way.
              "[[data-state=open]_&]:rotate-0 [[data-state=open]_&]:rtl:rotate-0",
            ],
        className,
      )}
    />
  );
});
