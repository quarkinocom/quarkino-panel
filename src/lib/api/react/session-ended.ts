/**
 * The note an ended session leaves for the sign-in page.
 *
 * When a refresh is refused the panel reloads the page, and `proxy.ts` sends
 * it on to sign-in. Without a note the operator met an empty form and no
 * reason: it looked like the panel had thrown them out at random. The note is
 * kept for this tab only and read once.
 */
const KEY = "panel.session-ended";

export function markSessionEnded(storage?: Storage): void {
  try {
    (storage ?? window.sessionStorage).setItem(KEY, "1");
  } catch {
    // No storage: the sign-in page simply says nothing.
  }
}

/** Whether a session just ended in this tab; asking forgets it. */
export function takeSessionEnded(storage?: Storage): boolean {
  try {
    const target = storage ?? window.sessionStorage;
    const ended = target.getItem(KEY) === "1";
    target.removeItem(KEY);
    return ended;
  } catch {
    return false;
  }
}
