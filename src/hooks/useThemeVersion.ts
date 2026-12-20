"use client";

import * as React from "react";

const subscribe = (onChange: () => void) => {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  return () => observer.disconnect();
};

/**
 * A value that changes whenever the theme does.
 *
 * Anything that has to hand a *resolved* colour to a library — a canvas, a
 * chart, an image — cannot use a token, and a colour resolved once is a colour
 * that is wrong the moment somebody switches to dark. This is the signal to
 * resolve again.
 *
 * It watches the class on `<html>` rather than subscribing to the theme
 * context, because the theme is also set by things that are not the context:
 * the pre-hydration script that avoids the flash, and whatever switcher a fork
 * ships. The DOM is the one thing all of them agree on.
 */
export function useThemeVersion(): string {
  return React.useSyncExternalStore(
    subscribe,
    () => document.documentElement.className,
    () => "",
  );
}
