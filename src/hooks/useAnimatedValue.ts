"use client";

import * as React from "react";

import { useReducedMotion } from "@/lib/motion";

/**
 * A number, tweened from what it was to what it is.
 *
 * **The value, never the glyphs.** The four blocks behind this all animate a
 * formatted string by splitting it into digit columns and rolling each one,
 * which is what `@number-flow/react` does — and its digit path is
 * `parseInt(character)`, so every digit of `۴۸٬۲۵۰` is `NaN`. Interpolating
 * the number and re-formatting it each frame through `src/lib/format.ts` is
 * correct in every numbering system for the same reason it is shorter: nothing
 * here ever looks at a digit.
 *
 * **It animates a change and never a mount.** The first value is returned as
 * it is. Counting up from zero to 48,250 puts tens of thousands of figures on
 * screen that were never true, in a panel whose job is to report facts, and it
 * withholds a number that was already known for the length of the animation. A
 * transition between two real values says something the static figure does
 * not — that it moved, and which way.
 *
 * **Hand-rolled, and that was measured rather than preferred.** The obvious
 * spelling was `animate()` from `motion`, re-exported through `@/lib/motion`
 * beside the other escape hatches. It costs **15.3 KB on every route** — on
 * `/signin` and `/_not-found` too, which animate nothing — because that module
 * is imported by the root layout and a static `animate` import defeats the
 * whole `LazyMotion` arrangement it exists to protect: the engine is meant to
 * be *fetched* when something animates, and a re-export puts it in the shared
 * chunk instead. Fifteen kilobytes to move a number, when the package this
 * issue refused was 7.5, is the alternative being worse than the thing it
 * replaced. Twenty lines of `requestAnimationFrame` cost nothing.
 *
 * `enabled` is a parameter rather than a call the caller skips, because a hook
 * behind an `if` is the one rule React cannot forgive. Off, it returns the
 * value untouched and starts nothing.
 *
 * **Reduced motion is asked rather than inherited.** This writes a number frame
 * by frame, so the global `prefers-reduced-motion` block in `globals.css`
 * cannot reach it — the exact property `@/lib/motion` exports
 * `useReducedMotion` for. Under the preference the new value simply appears.
 */
export function useAnimatedValue(value: number, enabled: boolean, durationMs = 600): number {
  const reduced = useReducedMotion();
  const [shown, setShown] = React.useState(value);
  // What is on screen, read without subscribing: a new value part-way through
  // starts from wherever the last tween got to rather than jumping back, and
  // reading it through state would restart the effect on every frame it sets.
  const current = React.useRef(value);

  React.useEffect(() => {
    if (!enabled || reduced || !Number.isFinite(value) || current.current === value) {
      current.current = value;
      setShown(value);
      return;
    }

    const from = current.current;
    const distance = value - from;
    let frame = 0;
    let start: number | null = null;

    const step = (now: number) => {
      start ??= now;
      const t = Math.min(1, (now - start) / durationMs);
      // Ease-out cubic. Fast first and slow last is the right way round for a
      // figure: the reader learns which direction it went immediately and the
      // last digits settle rather than snapping.
      const eased = 1 - (1 - t) ** 3;
      const next = from + distance * eased;
      current.current = next;
      setShown(next);
      if (t < 1) frame = requestAnimationFrame(step);
      else current.current = value;
    };

    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value, enabled, durationMs, reduced]);

  return shown;
}
