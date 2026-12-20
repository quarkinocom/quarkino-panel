"use client";

import * as React from "react";

import {
  NO_OVERFLOW,
  sameOverflow,
  scrollOverflow,
  type ScrollOverflow,
} from "@/components/ui/scroll-overflow";

/**
 * Watches one scroll container and reports which of its edges hides content.
 *
 * The arithmetic is `scroll-overflow.ts` and stays there, pure and testable
 * without a DOM. This is the React half — the part that cannot be tested that
 * way and that two components were about to write twice.
 *
 * Three decisions come from `SheetBody`, where they were paid for once,
 * and every one of them is load-bearing:
 *
 * - **The `setState` bails out on an unchanged reading** rather than writing an
 *   equal object. That is what stops a scroll event from being a render, and
 *   it is why `NO_OVERFLOW` is a frozen constant rather than a fresh literal.
 * - **`useLayoutEffect`, not `useEffect`.** The other paints one frame of a
 *   scrolled region with no line on it and corrects itself on the next; the
 *   divider and the content it separates belong in the same paint.
 * - **No dependency array.** The reading depends on the children's laid-out
 *   height, and nothing in a props list changes when a caller's content grows —
 *   a region holding a list that gained a row re-renders with identical props.
 *   Running after every render is safe precisely because of the bail-out above:
 *   a render that measures and finds nothing new schedules no other.
 *
 * `onScroll` is returned rather than attached, because the two callers put it
 * in different places: `SheetBody` is its own scroll container, and
 * `ScrollArea`'s is the viewport inside it.
 */
export function useScrollOverflow(
  ref: React.RefObject<HTMLElement | null>,
  enabled = true,
): { overflow: ScrollOverflow; measure: () => void } {
  const [hidden, setHidden] = React.useState<ScrollOverflow>(NO_OVERFLOW);

  const measure = React.useCallback(() => {
    const node = ref.current;
    if (!node) return;
    const next = scrollOverflow(node);
    setHidden((previous) => (sameOverflow(previous, next) ? previous : next));
  }, [ref]);

  React.useLayoutEffect(measure);

  /**
   * And the trigger a render is not: the viewport rotating, the on-screen
   * keyboard opening, `dvh` resolving to something else. Nothing about the
   * component changes when any of those happen, so only an observer can notice
   * — and it is the half the in-app browser pane cannot exercise at all, which
   * is why `e2e/sheet.spec.ts` asks a real browser instead.
   *
   * Kept apart from the measurement above so the subscription is set up once
   * rather than torn down and rebuilt after every render.
   */
  React.useLayoutEffect(() => {
    const node = ref.current;
    if (!enabled || !node || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [ref, enabled, measure]);

  // Reported as "nothing hidden" rather than not measured, so a caller can
  // turn the treatment off without the hook changing shape.
  return { overflow: enabled ? hidden : NO_OVERFLOW, measure };
}
