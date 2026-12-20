/**
 * An arrangement for a product with no endpoint to keep one.
 *
 * Without a server endpoint to keep one, the arranging
 * simply would not persist — the controls would move
 * tiles that snap back on the next load, which is worse than not offering them.
 * Deliberately the same shape as a server store so the screen above cannot
 * tell, and deliberately honest about `perUser` so it does not have to guess.
 */
import type { DashboardLayoutStore } from "./store.ts";
import { WIDGET_SIZES, type LayoutEntry } from "./types.ts";

const KEY = "dashboard-layout";

/**
 * Anything could be in storage — an older version of this panel, another tab,
 * a person who opened devtools. A stored arrangement that is read back
 * unchecked is a `size` of `"XXL"` reaching a `Record<WidgetSize, string>` and
 * a tile with no column span at all.
 */
function isEntry(value: unknown): value is LayoutEntry {
  if (!value || typeof value !== "object") return false;
  const entry = value as LayoutEntry;
  return (
    typeof entry.widgetKey === "string" &&
    WIDGET_SIZES.includes(entry.size) &&
    (entry.title === undefined || entry.title === null || typeof entry.title === "string") &&
    (entry.color === undefined || entry.color === null || typeof entry.color === "string")
  );
}

export const localDashboardLayoutStore: DashboardLayoutStore = {
  async save(entries) {
    // Storage throws in a private window and when a quota is full, and a
    // rejected promise is exactly what the caller is built to handle: the
    // arrangement goes back and the operator is told it did not save.
    window.localStorage.setItem(KEY, JSON.stringify(entries));
  },
  async load() {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return null;
    try {
      const parsed: unknown = JSON.parse(raw);
      if (!Array.isArray(parsed)) return null;
      const entries = parsed.filter(isEntry);
      // All-or-nothing rather than a partial arrangement: half a stored layout
      // is an order the operator never chose, and it would then be saved back
      // as though they had.
      return entries.length === parsed.length ? entries : null;
    } catch {
      return null;
    }
  },
  perUser: false,
};

/** Named for the test that reads what was actually written. */
export const STORAGE_KEY = KEY;
