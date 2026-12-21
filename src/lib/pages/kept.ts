"use client";
import * as React from "react";

/** Read by `browser-storage.ts`, which forgets these when the operator leaves. */
export const STORAGE_PREFIX = "page-keeps:";

const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  // Another tab of the same panel.
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

export function readKept(key: string): string | null {
  try {
    return window.localStorage.getItem(STORAGE_PREFIX + key);
  } catch {
    return null;
  }
}

/**
 * A word a page keeps in this browser, for what no request answers: the id of
 * something it started that the server never lists. `null` on the server, and
 * wherever the browser keeps nothing.
 */
export function useKept(key: string): [string | null, (value: string) => void] {
  const value = React.useSyncExternalStore(
    subscribe,
    () => readKept(key),
    () => null,
  );
  const keep = React.useCallback(
    (next: string) => {
      try {
        window.localStorage.setItem(STORAGE_PREFIX + key, next);
      } catch {
        // Not kept. What was started goes on all the same.
      }
      for (const listener of listeners) listener();
    },
    [key],
  );
  return [value, keep];
}
