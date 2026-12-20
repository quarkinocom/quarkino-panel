/**
 * What a fixture can be, beyond "here is a page of rows".
 *
 * `data-layer` is blunt about why this list is not shorter:
 *
 * > Fixtures must simulate reality, not a happy path: latency, an error
 * > response, an empty list, a page-2, and a partial-success bulk result. **A
 * > screen that has only ever seen the happy fixture has not been built.**
 *
 * Each scenario below exists because a screen has to render something specific
 * for it, and the only way to know whether it does is to be able to produce it
 * on demand. `loading-and-feedback` and `component-standards` between them
 * require five states from anything that renders data; four of these scenarios
 * are how you get to see four of them.
 */
import type { AppError } from "../app-error.ts";

export type ScenarioName =
  /** A full first page. The one everybody builds against. */
  | "populated"
  /** A later page, so pagination is exercised rather than assumed. */
  | "second-page"
  /**
   * No records — and **not** the same thing as zero.
   *
   * `component-standards`: *"Empty is not zero."* An empty result carries the
   * first action that would fill it; a zero is a measurement. Conflating them
   * makes a working system look broken, so the fixture layer can produce them
   * separately.
   */
  | "empty"
  /** Slow enough that every loading indicator actually appears. */
  | "slow"
  /** A failure, at any documented status. */
  | "error"
  /**
   * Some records succeeded and some did not.
   *
   * The state most often skipped and least often survivable: a bulk action over
   * 200 rows where 14 fail needs a per-record answer, never one aggregate
   * verdict.
   */
  | "partial";

export interface PartialOutcome {
  id: string;
  ok: boolean;
  /** Present when `ok` is false. Already normalised. */
  error?: AppError;
}

export interface PartialResult {
  succeeded: number;
  failed: number;
  outcomes: PartialOutcome[];
}

/**
 * How long a fixture takes to answer.
 *
 * The default is not zero. An instant fixture means every loading state is
 * skipped in development and first appears in front of an operator on a real
 * connection — which is how a panel ships a skeleton nobody has ever looked at.
 * `loading-and-feedback` sets the thresholds these have to cross: nothing shows
 * under 200 ms, and once shown it stays 400 ms.
 */
export const FIXTURE_LATENCY = {
  /** Enough to cross the 200 ms threshold and see an indicator appear. */
  normal: 300,
  /** Long enough to read the skeleton, watch it hold, and lose patience. */
  slow: 2500,
  /** For tests, which should not wait. */
  none: 0,
} as const;

export type LatencyProfile = keyof typeof FIXTURE_LATENCY;
