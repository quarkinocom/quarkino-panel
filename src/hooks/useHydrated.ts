"use client";

import { useSyncExternalStore } from "react";

const subscribeNever = () => () => {};
const yes = () => true;
const no = () => false;

/**
 * Whether the component is live in the browser: `false` in the server's HTML
 * and while React hydrates it, `true` from the render after.
 *
 * For a control that must not be used before it works. A form sent from the
 * server is on screen, and can be typed in and pressed, before its script has
 * arrived: what was typed is lost when React takes the fields over, and a
 * press is the browser's own submit, which does none of what the page meant.
 * On a fresh client render, with nothing to hydrate, it is `true` at once.
 *
 * `useSyncExternalStore` with a server snapshot of `false`, the pattern every
 * client-only fact here uses, rather than an effect that sets state.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(subscribeNever, yes, no);
}
