/**
 * One upstream refresh per refresh token, however many tabs asked with it.
 *
 * `RefreshCoordinator` keeps one refresh in flight per tab. Two tabs of one
 * browser share the panel's cookies but not that coordinator, so when the
 * access token expires under both they each ask this server to refresh, with
 * the same refresh token. Quarkino rotates the token and treats the reuse of a
 * rotated one as theft: the second refresh revokes the whole session family,
 * and the operator is signed out in every tab for having two of them open.
 *
 * So this server answers every refresh made with one token from one upstream
 * call. A caller that arrives while the call is running waits for it; one that
 * arrives shortly after it finished, still holding the old token because the
 * new cookie had not reached its tab yet, gets the same answer rather than a
 * second rotation. The window is short and the entry is dropped after it.
 */

/** How long a finished refresh still answers a late caller with the same token. */
export const SHARED_REFRESH_WINDOW_MS = 15_000;

interface Held<T> {
  result: Promise<T>;
  /** When the call finished, or null while it is still running. */
  settledAt: number | null;
}

export interface SharedCall<T> {
  (key: string, run: () => Promise<T>): Promise<T>;
  /** How many keys are held, for tests. */
  readonly size: number;
}

export interface SharedCallOptions<T> {
  windowMs?: number;
  now?: () => number;
  /**
   * Whether a finished call goes on answering late callers. A refusal that
   * says nothing about the token (a 429, a backend restarting) should not:
   * the next caller asks again.
   */
  keep?: (value: T) => boolean;
}

/**
 * A call shared by everyone who makes it with the same key while it runs and
 * for `windowMs` after. A call that throws, or whose answer `keep` refuses, is
 * not kept for late callers: the next one tries again.
 */
export function sharedCall<T>({
  windowMs = SHARED_REFRESH_WINDOW_MS,
  now = Date.now,
  keep = () => true,
}: SharedCallOptions<T> = {}): SharedCall<T> {
  const held = new Map<string, Held<T>>();

  const prune = () => {
    const at = now();
    for (const [key, entry] of held) {
      if (entry.settledAt !== null && at - entry.settledAt >= windowMs) held.delete(key);
    }
  };

  const call = (key: string, run: () => Promise<T>): Promise<T> => {
    prune();
    const existing = held.get(key);
    if (existing) return existing.result;
    const entry: Held<T> = { result: undefined as never, settledAt: null };
    entry.result = run().then(
      (value) => {
        if (keep(value)) entry.settledAt = now();
        else held.delete(key);
        return value;
      },
      (error: unknown) => {
        held.delete(key);
        throw error;
      },
    );
    held.set(key, entry);
    return entry.result;
  };

  return Object.defineProperty(call, "size", { get: () => held.size }) as SharedCall<T>;
}
