/**
 * Saved views for a product that has no endpoint for them.
 *
 * Where a backend has no `/admin/saved-views/` — Quarkino has five operations
 * for it — without this the feature would simply not exist in that fork. It
 * is deliberately the same shape as the server store so the screen above
 * cannot tell, which is what the acceptance criteria ask for.
 *
 * The one thing it does **not** hide: `shared` is `false`, and a screen that
 * shows sharing scopes should read it and say these views are on this browser.
 * A local store pretending to be a shared one is how an operator loses work
 * they thought was saved for the team.
 */
import type { SavedView, SavedViewStore } from "./saved-view.ts";

const KEY = "saved-views";

/** Where this lives in the browser — read by `browser-storage.ts`, which decides its fate on sign-out. */
export const STORAGE_KEY = KEY;

/** Anything could be in storage — another version, another tab, a person editing it. */
function isView(value: unknown): value is SavedView {
  if (!value || typeof value !== "object") return false;
  const view = value as SavedView;
  return (
    typeof view.id === "string" &&
    typeof view.resource === "string" &&
    typeof view.name === "string" &&
    typeof view.state === "object" &&
    view.state !== null
  );
}

function read(): SavedView[] {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(isView) : [];
  } catch {
    // Blocked, full, or holding something this version cannot read. A screen
    // with no saved views is a working screen; a screen that threw is not.
    return [];
  }
}

function write(views: SavedView[]): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(views));
  } catch {
    // The view is lost; the screen is not.
  }
}

/**
 * Ids that do not collide and do not need a clock.
 *
 * `Date.now()` would be the obvious choice and is the wrong one: two views
 * created in the same millisecond would share an id, and the value ends up in
 * a URL where it has to stay stable.
 */
function nextId(existing: SavedView[]): string {
  const used = new Set(existing.map((view) => view.id));
  let n = existing.length + 1;
  while (used.has(`view_${n}`)) n += 1;
  return `view_${n}`;
}

export const localSavedViewStore: SavedViewStore = {
  shared: false,

  list: async (resource) => read().filter((view) => view.resource === resource),

  create: async (view) => {
    const views = read();
    const created: SavedView = { ...view, id: nextId(views), mine: true };
    // A new default demotes the others, the same way the server's dedicated
    // endpoint does — otherwise two views both claim to be the default and
    // whichever loads first wins.
    const next = created.isDefault
      ? views.map((other) =>
          other.resource === created.resource ? { ...other, isDefault: false } : other,
        )
      : views;
    write([...next, created]);
    return created;
  },

  update: async (id, patch) => {
    const views = read();
    const current = views.find((view) => view.id === id);
    if (!current) throw new Error(`No saved view ${id}`);
    const updated = { ...current, ...patch };
    write(views.map((view) => (view === current ? updated : view)));
    return updated;
  },

  remove: async (id) => {
    write(read().filter((view) => view.id !== id));
  },

  setDefault: async (id) => {
    const views = read();
    const target = views.find((view) => view.id === id);
    if (!target) throw new Error(`No saved view ${id}`);
    write(
      views.map((view) =>
        view.resource === target.resource ? { ...view, isDefault: view.id === id } : view,
      ),
    );
  },
};
