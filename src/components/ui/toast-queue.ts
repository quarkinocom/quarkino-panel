/**
 * The toast queue's one decision, kept out of the component so a test can
 * hold it without a DOM.
 *
 * Before this the provider appended without limit, so twenty failures in a
 * bulk run were twenty cards stacked over the screen — the operator could no
 * longer see the page the failures were about.
 */

/** Three: enough for an outcome beside two in flight, and no more than a phone holds. */
export const DEFAULT_TOAST_LIMIT = 3;

export interface QueuedEntry {
  id: number;
  /** False once it is leaving. A leaving card is still in the queue until its exit animation ends. */
  open: boolean;
  pending?: boolean;
}

/**
 * Add `entry`, then put away the oldest open cards until at most `limit` are
 * open.
 *
 * **A pending card is never put away by the cap.** It is owed an outcome, and
 * the closure `toast.pending()` returned would then settle a card nobody can
 * see — the wait would vanish while the work went on. Nor is the card being
 * added: it has only just been announced. So when every other open card is
 * pending the stack runs over the limit rather than lose one, which is the
 * right failure: a stack one taller than planned is visible, a wait that
 * silently disappeared is not.
 */
export function admit<T extends QueuedEntry>(queue: readonly T[], entry: T, limit: number): T[] {
  const next = [...queue, entry];
  let excess = next.filter((item) => item.open).length - Math.max(1, limit);
  if (excess <= 0) return next;
  return next.map((item) => {
    if (excess > 0 && item.open && !item.pending && item !== entry) {
      excess -= 1;
      return { ...item, open: false };
    }
    return item;
  });
}
