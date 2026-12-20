/**
 * Palette usage, remembered in this browser.
 *
 * Quarkino has nowhere to put it — its search is stateless — so "persisted per user" is per user
 * *on this machine* until a fork has an endpoint. That is a real limitation and
 * the reason it is a seam rather than a hardcoded call to `localStorage`.
 */
import { EMPTY_USAGE, withUse, type PaletteUsage, type PaletteUsageStore } from "./types.ts";

const KEY = "palette-usage";

/** Where this lives in the browser — read by `browser-storage.ts`, which decides its fate on sign-out. */
export const STORAGE_KEY = KEY;

function isUsage(value: unknown): value is PaletteUsage {
  if (!value || typeof value !== "object") return false;
  const usage = value as PaletteUsage;
  return typeof usage.counts === "object" && usage.counts !== null && Array.isArray(usage.recent);
}

export const localPaletteUsageStore: PaletteUsageStore = {
  read: () => {
    try {
      const raw = window.localStorage.getItem(KEY);
      if (!raw) return EMPTY_USAGE;
      const parsed: unknown = JSON.parse(raw);
      return isUsage(parsed) ? parsed : EMPTY_USAGE;
    } catch {
      // Private mode, a full quota, or a shape this version cannot read. A
      // palette with no history is a working palette.
      return EMPTY_USAGE;
    }
  },

  record: (id) => {
    try {
      const raw = window.localStorage.getItem(KEY);
      const parsed: unknown = raw ? JSON.parse(raw) : null;
      const current = isUsage(parsed) ? parsed : EMPTY_USAGE;
      window.localStorage.setItem(KEY, JSON.stringify(withUse(current, id)));
    } catch {
      // The ordering is lost; the navigation is not.
    }
  },
};
