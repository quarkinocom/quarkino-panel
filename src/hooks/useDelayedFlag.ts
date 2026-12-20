"use client";

import * as React from "react";

export interface DelayedFlagOptions {
  /** Nothing is shown before this. A 40 ms response should be silent. */
  delay?: number;
  /** Once shown, it stays at least this long. */
  minDuration?: number;
}

/** `loading-and-feedback`: the two thresholds, in one place. */
export const INDICATOR_DELAY_MS = 200;
export const INDICATOR_MIN_DURATION_MS = 400;

/**
 * Turns "is it busy?" into "should an indicator be on screen?".
 *
 * Two rules, and they only make sense together. Below the delay, show nothing
 * — a skeleton that flashes on a fast response makes a quick panel feel
 * broken. Above it, stay for the minimum — an indicator that appears and
 * vanishes inside a frame reads as a glitch rather than as progress.
 *
 * The minimum applies only to something that actually appeared. Applying it to
 * a request that finished in 30 ms would make fast responses slower on
 * purpose, which is the opposite of the point.
 *
 * Every indicator in the panel goes through this, so the timing is one
 * decision rather than a number copied into each component.
 */
export function useDelayedFlag(
  active: boolean,
  { delay = INDICATOR_DELAY_MS, minDuration = INDICATOR_MIN_DURATION_MS }: DelayedFlagOptions = {},
) {
  const [visible, setVisible] = React.useState(false);
  const shownAt = React.useRef<number | null>(null);

  React.useEffect(() => {
    if (active) {
      const timer = setTimeout(() => {
        shownAt.current = Date.now();
        setVisible(true);
      }, delay);
      return () => clearTimeout(timer);
    }

    // Never made it on screen, so there is nothing to hold or to hide.
    if (shownAt.current === null) return;

    const remaining = Math.max(0, minDuration - (Date.now() - shownAt.current));
    const timer = setTimeout(() => {
      shownAt.current = null;
      setVisible(false);
    }, remaining);
    return () => clearTimeout(timer);
  }, [active, delay, minDuration]);

  return visible;
}
