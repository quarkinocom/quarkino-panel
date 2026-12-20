/**
 * Where a window was left, remembered per window identity.
 *
 * `window-manager`: an operator who arranged four log windows should not
 * rearrange them after every deploy. What persists is **geometry and state,
 * keyed on identity** — never content. A restored log window reconnects; it
 * does not replay a stale buffer as if it were live, which would be a lie
 * about what the operator is looking at.
 *
 * Applied **when a window opens** rather than restored as a batch on mount.
 * That is not only tidier: reading `localStorage` during the first client
 * render disagrees with the server's HTML, and restoring in an effect means a
 * setState in an effect, which React's own lint now refuses. Opening is
 * already a client event, so there is nothing to reconcile.
 */
import { clampGeometry, type Viewport, type WindowGeometry, type WindowState } from "./store.ts";

const KEY = "window-layout";

/** Where this lives in the browser — read by `browser-storage.ts`, which decides its fate on sign-out. */
export const STORAGE_KEY = KEY;

export interface PersistedWindow extends WindowGeometry {
  minimised: boolean;
  maximised: boolean;
}

type Layout = Record<string, PersistedWindow>;

function isPersisted(value: unknown): value is PersistedWindow {
  if (!value || typeof value !== "object") return false;
  const entry = value as PersistedWindow;
  return (
    typeof entry.inlineStart === "number" &&
    typeof entry.top === "number" &&
    typeof entry.width === "number" &&
    typeof entry.height === "number"
  );
}

function read(): Layout {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return {};
    return Object.fromEntries(
      Object.entries(parsed as Record<string, unknown>).filter(([, value]) => isPersisted(value)),
    ) as Layout;
  } catch {
    // Blocked, full, or written by a version that stored something else. A
    // window that opens where it always does is a working window.
    return {};
  }
}

/**
 * Saved geometry for one window, clamped into the viewport it is opening in.
 *
 * The clamp is the point. A layout saved on a 2560px display must not open
 * off-screen on a laptop, and the operator has no way to drag back something
 * they cannot see.
 */
export function savedGeometry(id: string, viewport: Viewport): PersistedWindow | null {
  const entry = read()[id];
  if (!entry) return null;
  return { ...entry, ...clampGeometry(entry, viewport) };
}

/** Write the whole layout. Called after a change settles, never per pointer move. */
export function saveLayout(windows: readonly WindowState[]): void {
  try {
    const layout: Layout = {};
    for (const window of windows) {
      layout[window.id] = {
        inlineStart: window.inlineStart,
        top: window.top,
        width: window.width,
        height: window.height,
        minimised: window.minimised,
        maximised: window.maximised,
      };
    }
    globalThis.localStorage.setItem(KEY, JSON.stringify(layout));
  } catch {
    // The arrangement is lost; the session is not.
  }
}
