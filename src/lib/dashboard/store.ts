/**
 * Where an operator's arrangement lives.
 *
 * One seam, two implementations, the shape `SavedViewStore` and
 * `PaletteUsageStore` already established: Quarkino's fork wires this to `PUT
 * /admin/dashboard/layout`, and a fork whose backend declares **no dashboard
 * operations** gets `localDashboardLayoutStore`.
 * The screen takes the store rather than deciding which product it is talking
 * to.
 *
 * What is deliberately **not** hidden is `perUser`. The arrangement is
 * personal: an operator adds tiles, reorders them, resizes and renames them,
 * and every one of those is a statement about how *they* work. A local store
 * keeps that per **browser**, so the same person on a laptop and a phone has
 * two dashboards and neither of them is wrong. Saying so is the difference
 * between a limitation and a lie, and it is the same field `SavedViewStore`
 * carries for the same reason.
 */
import type { LayoutEntry } from "./types.ts";

export interface DashboardLayoutStore {
  /**
   * Persist the whole arrangement. Order carries it, so this is not a patch.
   *
   * Rejects with an `AppError` like anything else that talks to a server, and
   * the caller is expected to put the arrangement back — see `useArrangement`.
   */
  save: (entries: LayoutEntry[]) => Promise<void>;
  /** Read the stored arrangement, or null when the operator has never saved one. */
  load: () => Promise<LayoutEntry[] | null>;
  /**
   * False for a local store. A screen that says "your dashboard" should read
   * this and say *on this browser* instead, rather than implying a server
   * remembers.
   */
  perUser: boolean;
}
