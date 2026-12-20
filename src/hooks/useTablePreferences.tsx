"use client";

import * as React from "react";

/**
 * What a person has done to a table's columns.
 *
 * Deliberately separate from `ListQuery`: a filter is a question about the
 * records and this is a statement about the operator's screen. Quarkino stores
 * both together in a saved view — its `query` field is an open schema — but
 * that is the fork's decision.
 */
export interface ColumnPreferences {
  /** Column ids in the order they should appear. Unlisted ids keep their declared order, after these. */
  order?: string[];
  hidden?: string[];
  /** Column id → width in CSS pixels. */
  widths?: Record<string, number>;
}

export const EMPTY_PREFERENCES: ColumnPreferences = {};

/**
 * Every table's arrangement is kept under this prefix and its own id — read by
 * `browser-storage.ts`, which decides its fate on sign-out.
 */
export const STORAGE_PREFIX = "table-preferences:";

/**
 * Where a table's column arrangement is kept.
 *
 * One seam, two implementations, exactly as `SavedViewStore` is — and it is a
 * seam for the same reason, a backend may or may not have the endpoint.
 * Quarkino has `GET`/`PATCH /me/preferences` — *"unregistered keys
 * are refused"* — and `PUT /admin/navigation/preferences`, whose body is
 * `pinned` / `hidden` / `order`. That last one is this shape, one axis over,
 * already shipped.
 *
 * **The snapshot is synchronous and the save is not.** `useSyncExternalStore`
 * needs a value it can return during render, so a server-backed store answers
 * from whatever cache it already has — TanStack Query, in a fork — and persists
 * in the background. Making `snapshot` async instead would mean every table
 * renders its columns twice, which is a worse contract than an eventually
 * consistent write.
 *
 * `shared` is the field a screen reads to tell an operator the truth, and it is
 * here for the reason `local-store.ts` gives about saved views: *a local store
 * pretending to be a shared one is how an operator loses work they thought was
 * saved for the team.*
 */
export interface ColumnPreferenceStore {
  /** Called when anything changes — another tab, another device, a refetch. */
  subscribe: (listener: () => void) => () => void;
  /** Must be referentially stable for an unchanged value, or the table loops. */
  snapshot: (id: string) => ColumnPreferences;
  /** Fire and forget. A failed write loses a preference, never the table. */
  save: (id: string, next: ColumnPreferences) => void;
  /** False for a browser store, so a screen can say where these live. */
  shared: boolean;
}

/**
 * Column preferences in this browser, for a fork with nowhere to put them.
 *
 * **This is per browser, not per user**, and the difference matters enough to
 * say rather than imply: an operator who hides three columns at their desk
 * still sees them on their laptop. It is the default because it is the only
 * one the base can implement — an endpoint belongs to a product.
 *
 * `useSyncExternalStore` rather than an effect that calls `setState`. The
 * effect version is the obvious one and it is wrong twice over: it triggers a
 * cascading render, which React's own lint rule now refuses, and it makes the
 * *first* client render disagree with the server's HTML unless it is careful.
 * A server snapshot of "no preferences" is the honest answer during SSR —
 * `localStorage` genuinely does not exist there — and the stored value arrives
 * on the first client read. Subscribing also gets cross-tab agreement for
 * nothing: an operator with the same list open twice sees one arrangement.
 */
export const localColumnPreferenceStore: ColumnPreferenceStore = {
  subscribe,
  snapshot: (id) => snapshot(`${STORAGE_PREFIX}${id}`),
  save: (id, next) => {
    write(`${STORAGE_PREFIX}${id}`, next);
    emit();
  },
  shared: false,
};

/**
 * The store every table below this reads.
 *
 * A provider rather than a prop, on `ClockProvider`'s reasoning: the
 * consumer is `DataTable`, which is rendered by `ListShell`, which is rendered
 * by a screen — threading a store through three components would be API surface
 * both forks inherit for a wiring decision taken once, at the top, by one of
 * them.
 */
const StoreContext = React.createContext<ColumnPreferenceStore>(localColumnPreferenceStore);

export function ColumnPreferencesProvider({
  store,
  children,
}: {
  store: ColumnPreferenceStore;
  children: React.ReactNode;
}) {
  return <StoreContext.Provider value={store}>{children}</StoreContext.Provider>;
}

/** Whether what an operator arranges here follows them to another machine. */
export function useColumnPreferenceStore(): ColumnPreferenceStore {
  return React.useContext(StoreContext);
}

export function useTablePreferences(
  id: string,
): [ColumnPreferences, (next: ColumnPreferences) => void] {
  const store = useColumnPreferenceStore();

  const preferences = React.useSyncExternalStore(
    store.subscribe,
    () => store.snapshot(id),
    // `localStorage` genuinely does not exist on the server, and a server-backed
    // store has not fetched yet. Empty is the honest answer for both.
    () => EMPTY_PREFERENCES,
  );

  const update = React.useCallback((next: ColumnPreferences) => store.save(id, next), [store, id]);

  return [preferences, update];
}

/* ---- The store ---------------------------------------------------------- */

const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  // Another tab. `storage` fires only in the *other* tabs, which is why the
  // writer below also notifies this one by hand.
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

function emit() {
  for (const listener of listeners) listener();
}

/**
 * Parsed once per stored string, and cached by it.
 *
 * `useSyncExternalStore` compares snapshots by identity and re-renders on any
 * change, so returning a freshly parsed object every call is an infinite loop
 * rather than a performance note.
 */
const cache = new Map<string, { raw: string | null; value: ColumnPreferences }>();

function snapshot(key: string): ColumnPreferences {
  const raw = readRaw(key);
  const cached = cache.get(key);
  if (cached && cached.raw === raw) return cached.value;
  const parsed = parse(raw);
  cache.set(key, { raw, value: parsed });
  return parsed;
}

/**
 * Storage that is allowed to be unavailable.
 *
 * `localStorage` throws rather than returning null in a private window with
 * site data blocked, and a table that fails to render because a preference
 * could not be read has traded a feature for the whole screen.
 */
function readRaw(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function parse(raw: string | null): ColumnPreferences {
  if (!raw) return EMPTY_PREFERENCES;
  try {
    const parsed: unknown = JSON.parse(raw);
    return isPreferences(parsed) ? parsed : EMPTY_PREFERENCES;
  } catch {
    return EMPTY_PREFERENCES;
  }
}

function write(key: string, value: ColumnPreferences) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Full, or blocked. The preference is lost; the table is not.
  }
}

/**
 * Anything could be in storage — another version of this app, another tab, a
 * person editing it by hand. Parsed, never trusted.
 */
export function isPreferences(value: unknown): value is ColumnPreferences {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as ColumnPreferences;
  if (candidate.order && !Array.isArray(candidate.order)) return false;
  if (candidate.hidden && !Array.isArray(candidate.hidden)) return false;
  if (candidate.widths && typeof candidate.widths !== "object") return false;
  return true;
}

/**
 * Declared columns arranged by a preference, with the ones it never mentioned
 * left where they were.
 *
 * The rule about unknown ids is what makes a stored preference survive the
 * next release: a column added after the preference was saved appears rather
 * than vanishing, and a column since removed is skipped rather than throwing.
 *
 * ## Undecided is not the same as decided-to-show
 *
 * `hidden` is a list, so *absent from it* has to carry two meanings, and this
 * is where they are separated:
 *
 * | | |
 * |---|---|
 * | `hidden` is `undefined` | this operator has never touched the visibility menu, so a column's own `defaultHidden` stands |
 * | `hidden` is an array, `[]` included | they have, and their arrangement is the whole answer |
 *
 * Without that distinction `defaultHidden` would be either permanent — a
 * column nothing can turn on — or useless, undone by the first unrelated
 * toggle. `ColumnVisibility` writes the complete resolved list on its first
 * change, so the handover happens exactly once and at the right moment.
 *
 * The field is optional on the parameter type rather than on `DataColumn`,
 * because this function is generic over `{ id: string }` and is also called
 * with things that are not columns.
 */
export function applyColumnPreferences<T extends { id: string; defaultHidden?: boolean }>(
  columns: readonly T[],
  preferences: ColumnPreferences,
): T[] {
  const hidden = new Set(
    preferences.hidden ??
      columns.filter((column) => column.defaultHidden).map((column) => column.id),
  );
  const visible = columns.filter((column) => !hidden.has(column.id));
  if (!preferences.order?.length) return visible;

  const byId = new Map(visible.map((column) => [column.id, column]));
  const ordered: T[] = [];
  for (const id of preferences.order) {
    const column = byId.get(id);
    if (column) {
      ordered.push(column);
      byId.delete(id);
    }
  }
  // Whatever the preference did not name keeps its declared order, after the
  // columns it did.
  return [...ordered, ...visible.filter((column) => byId.has(column.id))];
}

/** Move one id within an order, producing a complete order for all columns. */
export function moveColumn(order: string[], id: string, delta: number): string[] {
  const index = order.indexOf(id);
  if (index === -1) return order;
  const target = index + delta;
  if (target < 0 || target >= order.length) return order;
  const next = [...order];
  next.splice(index, 1);
  next.splice(target, 0, id);
  return next;
}
