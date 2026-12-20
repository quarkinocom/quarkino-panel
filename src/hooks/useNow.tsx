"use client";

import * as React from "react";

/**
 * How often the shared clock advances.
 *
 * Thirty seconds, because the shortest thing anything reads off it is a
 * relative time and the first boundary a relative time crosses is a minute. A
 * one-second tick would re-render every timestamp on the page sixty times an
 * hour to change nothing; a five-minute tick would leave "just now" on screen
 * for four minutes after it stopped being true.
 */
export const CLOCK_INTERVAL_MS = 30_000;

/**
 * One interval for the whole page, however many readers there are.
 *
 * The obvious spelling — `useEffect` with its own `setInterval` per component —
 * is one timer per row, and a list is a hundred rows. This is one timer that
 * exists only while somebody is subscribed.
 */
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | null = null;
/**
 * Cached, and that is not an optimisation.
 *
 * `useSyncExternalStore` calls `getSnapshot` more than once per render and
 * throws when two calls disagree — "The result of getSnapshot should be cached
 * to avoid an infinite loop" — so returning `Date.now()` directly from it is a
 * crash rather than a slightly wrong clock.
 */
let now = 0;

/**
 * An instant every {@link useNow} below this point reads instead of the clock.
 *
 * `undefined` rather than `null` is the "no provider" value, because `null` is
 * a reading this hook genuinely returns — *there is no clock here* — and a
 * default that collides with a legitimate answer cannot be told apart from one.
 */
const ClockContext = React.createContext<number | undefined>(undefined);

/** Subscribing to a clock nothing reads is a timer for nothing. */
const noSubscription = () => () => {};

/**
 * One instant for everything underneath, instead of the clock.
 *
 * The shape is `DirectionProvider`'s, which this repo already mounts for the
 * same reason: a setting that most components should inherit rather than be
 * handed. `RelativeTime` keeps its own `now` prop for the one reading a caller
 * has an instant for; this is for the callers that render a *component* which
 * renders a time — `AuditTimeline`, `NotificationCentre`, `DashboardGrid` —
 * and would otherwise each need a `now` prop of their own, forwarded through
 * their rows, existing for no consumer but the catalogue.
 *
 * **A pinned clock is also a clock the server has**, which is the half that is
 * easy to miss. With no provider this hook returns `null` during SSR and the
 * component renders what it can say without a clock; with one, both sides
 * compute the same reading from the same number and there is nothing to
 * hydrate wrong.
 *
 * Its caller today is the catalogue: three cells whose fixtures carry fixed
 * instants and whose committed screenshots must therefore say the same thing
 * in a year. A fork rendering real records wants the clock and passes nothing.
 */
export function ClockProvider({ now, children }: { now: number; children: React.ReactNode }) {
  return <ClockContext.Provider value={now}>{children}</ClockContext.Provider>;
}

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  if (timer === null) {
    now = Date.now();
    timer = setInterval(() => {
      now = Date.now();
      for (const listener of listeners) listener();
    }, CLOCK_INTERVAL_MS);
  }
  return () => {
    listeners.delete(onChange);
    if (listeners.size === 0 && timer !== null) {
      clearInterval(timer);
      timer = null;
    }
  };
}

function getSnapshot() {
  // The first reader arrives before `subscribe` runs, and a zero would be read
  // as 1970 by everything downstream.
  if (now === 0) now = Date.now();
  return now;
}

/**
 * `null`, and the null is the whole point.
 *
 * A server has no idea what time it is *for the reader*, and it certainly does
 * not have the browser's clock — so anything derived from one is a value the
 * two sides compute differently and React hydrates into a mismatch. Returning
 * `null` makes that unrepresentable: a component reading this gets "no clock
 * yet" on the server and renders whatever it can say without one.
 */
function getServerSnapshot(): null {
  return null;
}

/**
 * The current instant, or `null` where there is no clock to read.
 *
 * `null` on the server and on the first client render; a millisecond timestamp
 * from then on, advancing every {@link CLOCK_INTERVAL_MS}.
 *
 * **It exists because reading the clock during render is a hydration
 * mismatch**, and this repo had three of them: `AuditTimeline`,
 * `NotificationCentre` and `DashboardGrid` each called `formatRelativeTime`
 * with its default `now`, which is `Date.now()` evaluated while rendering. For
 * a value days old the rounding grid is twelve hours wide and nothing ever
 * shows; for one seconds old the grid is one second, and the server's HTML and
 * the browser's first render disagree on very nearly every request. All three
 * render through `RelativeTime` now, and the measurement says so:
 * two of the 111 catalogue pages threw *"Hydration failed because the server
 * rendered text didn't match the client"* on every visual run, and the one
 * suite that pins a clock is the one suite that was not watching the console.
 *
 * The ticking is the second reason, and it is the one an operator notices: a
 * panel is opened once and kept open all day (`performance-budget`), so a
 * relative time computed once at page load says "2 minutes ago" six hours
 * later.
 */
export function useNow(): number | null {
  const pinned = React.useContext(ClockContext);
  // Both hooks run on every render, because one of them cannot be skipped on
  // the strength of a value. What the pin does change is which subscription is
  // taken out: a subtree reading a fixed instant has no reason to hold the
  // interval open, and a `subscribe` that changes identity is a re-subscribe
  // React already knows how to do.
  const live = React.useSyncExternalStore(
    pinned === undefined ? subscribe : noSubscription,
    getSnapshot,
    getServerSnapshot,
  );
  return pinned ?? live;
}

/* ---- The second hand ---------------------------------------------------- */

/**
 * A one-second clock beside the thirty-second one, for the one reader that
 * needs it: a countdown somebody is waiting on. Held on the same terms —
 * one interval for the whole page however many countdowns read it, and only
 * while one of them is running — so a "resend in 0:42" does not bring a
 * `setInterval` per component back through the side door.
 */
const secondListeners = new Set<() => void>();
let secondTimer: ReturnType<typeof setInterval> | null = null;
let secondNow = 0;

function subscribeSeconds(onChange: () => void) {
  secondListeners.add(onChange);
  if (secondTimer === null) {
    secondNow = Date.now();
    secondTimer = setInterval(() => {
      secondNow = Date.now();
      for (const listener of secondListeners) listener();
    }, 1000);
  }
  return () => {
    secondListeners.delete(onChange);
    if (secondListeners.size === 0 && secondTimer !== null) {
      clearInterval(secondTimer);
      secondTimer = null;
    }
  };
}

function getSecondSnapshot() {
  // While nothing is subscribed the hand is not moving, so the last reading
  // can be minutes old — and a countdown that starts from it draws "6:00" for
  // a frame before the subscription corrects it. A second's staleness is the
  // threshold rather than any at all, so two reads in one render still agree.
  if (secondTimer === null && Date.now() - secondNow >= 1000) secondNow = Date.now();
  return secondNow;
}

/**
 * Whole seconds left until `deadline` (an epoch millisecond), counting down
 * once a second and stopping at zero.
 *
 * `null` when there is no deadline, and on the server — where there is no
 * clock this page agrees with, so a countdown rendered there would disagree
 * with the first one the browser draws. It subscribes only while there is time
 * left, so a finished countdown holds no interval open.
 *
 * Rounded **up**: "0:01" is on screen until the second is really over, and the
 * control it gates is never enabled while it still reads one second.
 */
export function useCountdown(deadline: number | null): number | null {
  const [running, setRunning] = React.useState(deadline !== null);
  const now = React.useSyncExternalStore(
    running ? subscribeSeconds : noSubscription,
    getSecondSnapshot,
    getServerSnapshot,
  );
  if (deadline === null || now === null) {
    if (running && deadline === null) setRunning(false);
    return null;
  }
  const left = Math.max(0, Math.ceil((deadline - now) / 1000));
  // Adjusting state while rendering, the guarded form: subscribe while there
  // is time left, and let go of the clock the render it reaches zero.
  if (running !== left > 0) setRunning(left > 0);
  return left;
}
