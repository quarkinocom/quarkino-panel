"use client";

import * as React from "react";

/**
 * The title a page lends the phone's top bar.
 *
 * Below `lg` the shell's bar is the way back up from a page the menu does not
 * list. The design puts the page's own title in that bar, beside the arrow,
 * rather than a second header under it — so the page says what it is called,
 * and the bar draws it. One page at a time: the latest to publish wins, and a
 * page that leaves takes its title with it.
 */
let current: string | null = null;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Lends `title` to the top bar while the caller is mounted. Nothing lends nothing. */
export function usePublishShellTitle(title: string | null | undefined): void {
  React.useEffect(() => {
    if (!title) return;
    current = title;
    emit();
    return () => {
      if (current === title) {
        current = null;
        emit();
      }
    };
  }, [title]);
}

/** The title the page has lent the top bar, if any. */
export function useShellTitle(): string | null {
  return React.useSyncExternalStore(
    subscribe,
    () => current,
    () => null,
  );
}
