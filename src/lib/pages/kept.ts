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

/** Keeps it, for a `useKept` anywhere on the page to read. */
export function keep(key: string, value: string): void {
  try {
    window.localStorage.setItem(STORAGE_PREFIX + key, value);
  } catch {
    // Not kept. What was started goes on all the same.
  }
  for (const listener of listeners) listener();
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
  const set = React.useCallback((next: string) => keep(key, next), [key]);
  return [value, set];
}
