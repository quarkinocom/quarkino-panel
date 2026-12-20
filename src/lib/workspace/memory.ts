import { WORKSPACE_COOKIE } from "./resolve";

/**
 * The workspace this browser chose last, kept in a cookie.
 *
 * A cookie rather than local storage because the server renders the page: a
 * value only the browser can read would render one workspace and hydrate
 * another. Read through `useSyncExternalStore`, with the server's own reading
 * as the server snapshot, so the two agree on the first paint and the browser's
 * copy takes over after it.
 *
 * Per browser, not per operator — the same honesty `useTablePreferences` owes:
 * a fork whose backend remembers a default workspace passes it as the first
 * entry of the list instead.
 */
const listeners = new Set<() => void>();

/** A year: the choice is a habit, and a habit outlives a session. */
const MAX_AGE_SECONDS = 60 * 60 * 24 * 365;

export function readRememberedWorkspace(): string | null {
  if (typeof document === "undefined") return null;
  for (const part of document.cookie.split(/;\s*/)) {
    const [name, ...rest] = part.split("=");
    if (name === WORKSPACE_COOKIE) {
      const value = decodeURIComponent(rest.join("="));
      return value === "" ? null : value;
    }
  }
  return null;
}

export function rememberWorkspace(id: string): void {
  if (typeof document === "undefined" || readRememberedWorkspace() === id) return;
  // Not HttpOnly on purpose: it names a workspace, not a credential, and the
  // browser is what writes it. `SameSite=Lax` like every cookie of ours.
  document.cookie = `${WORKSPACE_COOKIE}=${encodeURIComponent(id)}; Path=/; Max-Age=${MAX_AGE_SECONDS}; SameSite=Lax`;
  for (const listener of listeners) listener();
}

export function subscribeRememberedWorkspace(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
