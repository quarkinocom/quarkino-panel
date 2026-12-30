"use client";
import * as React from "react";

/** The conversation that has just left this operator's desk, and where it went. */
export interface Departure {
  /** What it was called. */
  headline: string;
  /** Where the server names no team, or none that can be read, there is none. */
  team: string | null;
}

let last: Departure | null = null;
const listeners = new Set<() => void>();

/** Said on the desk after the page moves on, and gone once another is opened. */
export function setDeparture(next: Departure | null): void {
  last = next;
  for (const tell of listeners) tell();
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
export const useDeparture = () =>
  React.useSyncExternalStore(
    subscribe,
    () => last,
    () => null,
  );
