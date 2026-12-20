/**
 * Tour dismissals, remembered in this browser.
 *
 * Neither backend has anywhere to put them, so "per user" means *per user on
 * this machine*. That is a real limitation and the reason this is one
 * implementation of a seam rather than a call to `localStorage` inside a
 * component.
 */
import type { TourDismissal, TourDismissalStore } from "./types.ts";

const KEY = "tour-dismissals";

/** Where this lives in the browser — read by `browser-storage.ts`, which decides its fate on sign-out. */
export const STORAGE_KEY = KEY;

function isDismissal(value: unknown): value is TourDismissal {
  if (!value || typeof value !== "object") return false;
  const entry = value as TourDismissal;
  return typeof entry.tourId === "string" && typeof entry.version === "number";
}

function read(): TourDismissal[] {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(isDismissal) : [];
  } catch {
    // Blocked, full, or holding a shape this version cannot read. Seeing a
    // tour twice is a smaller failure than a screen that threw.
    return [];
  }
}

function write(entries: TourDismissal[]): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(entries));
  } catch {
    // The tour will run again. Nothing else is lost.
  }
}

export const localTourDismissalStore: TourDismissalStore = {
  read,

  dismiss: (tourId, version) => {
    const entries = read().filter((entry) => entry.tourId !== tourId);
    write([...entries, { tourId, version }]);
  },

  reset: (tourId) => {
    write(read().filter((entry) => entry.tourId !== tourId));
  },
};
