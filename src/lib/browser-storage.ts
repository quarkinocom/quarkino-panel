import { STORAGE_KEY as DASHBOARD_LAYOUT } from "./dashboard/local-store.ts";
import { STORAGE_KEY as TOUR_DISMISSALS } from "./help/local-store.ts";
import { STORAGE_PREFIX as KEPT_BY_PAGES } from "./pages/kept.ts";
import { STORAGE_KEY as PALETTE_USAGE } from "./palette/local-store.ts";
import { STORAGE_PREFIX as UNSENT } from "./unsent/local-store.ts";
import { STORAGE_KEY as SAVED_VIEWS } from "./views/local-store.ts";
import { STORAGE_KEY as WINDOW_LAYOUT } from "./windows/persistence.ts";
import { STORAGE_PREFIX as TABLE_PREFERENCES } from "../hooks/useTablePreferences.tsx";
import { THEME_STORAGE_KEY as THEME } from "../context/theme-init.ts";

/**
 * Everything the base keeps in this browser, and what happens to it when the
 * operator leaves.
 *
 * Every store here says of itself that it is **per browser, not per user**,
 * which was true and was the whole problem: operators share machines — a
 * support desk, a warehouse terminal — and signing out cleared the query cache
 * and nothing else. The next person on that browser inherited the last one's
 * saved views, with their filter values and search text (a customer's name is
 * a typical one), the screens they used most, their layouts and their tours.
 *
 * **Operator data goes when the session does**, by sign-out or by expiry.
 * **A device preference stays**, because it describes the screen rather than
 * the person: the theme, and the locale, which is a cookie and not in here.
 *
 * Cleared rather than namespaced by user id, decided rather than defaulted:
 *
 * - A namespace keeps the previous operator's data *at rest* on a shared
 *   machine — out of the next person's screens, and in their devtools. The
 *   search text is the part that should not be left behind at all.
 * - A namespace needs the user's id at every read, including the reads that
 *   happen before anything knows who is signed in.
 * - What an operator loses is what a browser store was only ever able to keep:
 *   this browser's copy. A view that should follow its owner belongs on a
 *   server, and that store is a fork's — Quarkino has `/admin/saved-views/`
 *   and `/me/preferences`, and a fork wiring them loses nothing here.
 *
 * A key the base writes must be in one of the two lists below;
 * `tests/lib/browser-storage.test.tsx` fails on a writer it has not heard of.
 */
export const OPERATOR_KEYS: readonly string[] = [
  SAVED_VIEWS,
  PALETTE_USAGE,
  DASHBOARD_LAYOUT,
  WINDOW_LAYOUT,
  TOUR_DISMISSALS,
];

/** Operator data kept under a prefix — one key per table, and one per thing a page keeps. */
export const OPERATOR_PREFIXES: readonly string[] = [TABLE_PREFERENCES, KEPT_BY_PAGES];
/** Operator data kept under a prefix — one key per table, and one per piece of unsent work. */
export const OPERATOR_PREFIXES: readonly string[] = [TABLE_PREFERENCES, UNSENT];

/** Kept on sign-out: a fact about this device, not about who is using it. */
export const DEVICE_KEYS: readonly string[] = [THEME];

/**
 * Forget the operator who just left. Only the keys named above: a fork that
 * adds a store adds its key to one of the lists, and anything unnamed is left
 * alone, because clearing the whole origin would take every device preference
 * with it.
 *
 * Storage that throws — a private window, site data blocked — has nothing to
 * forget, and a sign-out must never fail because of it.
 */
export function forgetOperator(storage?: Storage): void {
  try {
    const target = storage ?? window.localStorage;
    const doomed: string[] = [];
    for (let index = 0; index < target.length; index += 1) {
      const key = target.key(index);
      if (key === null) continue;
      if (
        OPERATOR_KEYS.includes(key) ||
        OPERATOR_PREFIXES.some((prefix) => key.startsWith(prefix))
      ) {
        doomed.push(key);
      }
    }
    // Collected first: removing while walking by index skips the neighbour.
    for (const key of doomed) target.removeItem(key);
  } catch {
    // Nothing reachable to forget.
  }
}
