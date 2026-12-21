/**
 * What an operator has entered and not sent yet, kept through a reload.
 *
 * For work done in many small steps and sent together, where closing the page
 * by accident would mean doing all of it again. One list per piece of work,
 * under this prefix and the work's own id. It is this browser's copy and never
 * the record: what the server has taken is removed from it.
 */

/** Read by `browser-storage.ts`, which decides its fate on sign-out. */
export const STORAGE_PREFIX = "unsent:";

/** The entries kept for `id`, without any this version cannot read. */
export function readUnsent<T>(id: string, isEntry: (value: unknown) => value is T): T[] {
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(STORAGE_PREFIX + id) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter(isEntry) : [];
  } catch {
    // Blocked, or holding a shape nobody wrote. The page starts empty.
    return [];
  }
}

export function writeUnsent(id: string, entries: readonly unknown[]): void {
  try {
    if (entries.length === 0) window.localStorage.removeItem(STORAGE_PREFIX + id);
    else window.localStorage.setItem(STORAGE_PREFIX + id, JSON.stringify(entries));
  } catch {
    // Blocked or full. The page still holds them; only a reload loses them.
  }
}
