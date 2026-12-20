/**
 * Generic records to page through.
 *
 * `panel-foundation` names this file's constraint directly: no fixtures with
 * real domain data — and gives the test: could this file be dropped into
 * another product's fork unchanged?
 *
 * So there are no orders, coupons or taxonomies here. A record has an id, a
 * name, a status and two dates, because that is the shape a DataTable, a
 * DetailShell and a SavedView all need in order to be built, and it is the
 * shape records share once their vocabulary is removed.
 *
 * A fork replaces this file with its own, typed against its generated client.
 * That is where a spec change should break a build — the fork is what talks to
 * the spec.
 */

/** Deliberately colourless. `StatusChip` takes `{ label, tone }`, not a domain status. */
export type RecordStatus = "active" | "pending" | "blocked" | "archived";

export interface DemoRecord {
  id: string;
  name: string;
  status: RecordStatus;
  /** ISO day. What is *stored* is always an ISO day — see `src/lib/calendar.ts`. */
  createdAt: string;
  updatedAt: string;
  /** A number to right-align, format and total. */
  amount: number;
}

const STATUSES = ["active", "pending", "blocked", "archived"] as const satisfies RecordStatus[];

/**
 * A deterministic page of records.
 *
 * No `Math.random()` and no `Date.now()`. `testing` requires fixtures to be
 * deterministic, and there is a second reason beyond flaky tests: a fixture
 * that changes between two runs makes a visual-regression diff unusable,
 * and one that reads the clock renders differently on the server and the client
 * and hydrates into a mismatch.
 *
 * The values are derived from the index, so page 2 is genuinely different from
 * page 1 rather than the same rows with a different heading — which is the bug
 * a fixture is supposed to help you find.
 */
export function seedRecords(count: number, offset = 0): DemoRecord[] {
  return Array.from({ length: count }, (_, index) => {
    const n = offset + index + 1;
    return {
      id: `rec_${String(n).padStart(4, "0")}`,
      name: `Record ${n}`,
      // A remainder by the length is always an index the list has.
      status: STATUSES[n % STATUSES.length] ?? STATUSES[0],
      // Anchored to a fixed day rather than today's, for the same reason.
      createdAt: dayOffsetFrom("2026-01-01", -n),
      updatedAt: dayOffsetFrom("2026-01-01", -Math.floor(n / 3)),
      amount: 1000 + n * 137,
    };
  });
}

/** An ISO day this many days from an anchor, without touching the clock. */
function dayOffsetFrom(anchor: string, days: number): string {
  const date = new Date(`${anchor}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}
