/**
 * The note an ended session leaves for the sign-in page.
 *
 * When a refresh is refused the panel reloads the page, and `proxy.ts` sends
 * it on to sign-in. Without a note the operator met an empty form and no
 * reason: it looked like the panel had thrown them out at random. The note is
 * kept for this tab only and read once.
 */
const KEY = "panel.session-ended";

export function markSessionEnded(reason = "", storage?: Storage): void {
  try {
    (storage ?? window.sessionStorage).setItem(KEY, reason || "1");
  } catch {
    // No storage: the sign-in page simply says nothing.
  }
}

/**
 * What to say of a session that just ended in this tab: the server's own reason,
 * `true` where it gave none, `false` where none ended. Asking forgets it.
 */
export function takeSessionEnded(storage?: Storage): string | boolean {
  try {
    const target = storage ?? window.sessionStorage;
    const kept = target.getItem(KEY);
    target.removeItem(KEY);
    return kept === "1" ? true : (kept ?? false);
  } catch {
    return false;
  }
}
