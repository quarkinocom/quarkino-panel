"use client";

import * as React from "react";

/**
 * A media query, read as an external store rather than mirrored into state.
 *
 * `useSyncExternalStore` and not `useState` + `useEffect`: the media query
 * *is* the source of truth, and copying it into state means a render where the
 * copy is stale — which for `prefers-reduced-motion` is the one render that
 * plays the animation the reader asked not to see.
 *
 * The server snapshot is `false` for every query. A server cannot know the
 * viewport or the pointer, and guessing produces a hydration mismatch on
 * whichever half of the users it guessed wrong about.
 */
export function useMediaQuery(query: string): boolean {
  const subscribe = React.useCallback(
    (onChange: () => void) => {
      const list = window.matchMedia(query);
      list.addEventListener("change", onChange);
      return () => list.removeEventListener("change", onChange);
    },
    [query],
  );

  return React.useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false,
  );
}

/**
 * Below `md`: the width at which a dialog becomes a bottom sheet, a menu an
 * action sheet and a table a list of cards.
 *
 * Where the two are the same elements arranged differently, CSS does it and
 * this is not needed. This is for the cases that render something else.
 */
export function useIsMobile(): boolean {
  return useMediaQuery(MOBILE_QUERY);
}

export const MOBILE_QUERY = "(width < 48rem)";
