/**
 * Asking again until a piece of work has finished.
 *
 * Quarkino has a read endpoint for work that finishes later, `GET
 * /me/data-export`, whose status is `request.status`, one of `PENDING | READY |
 * FAILED | EXPIRED`. Nothing here reads that field: the caller says what
 * *finished* means, as a predicate, so the next such endpoint fits without a
 * change here whatever its status is called.
 *
 * The cache's defaults (`query-client.ts`) are argued for a list: sixty
 * seconds fresh, refetch on focus. None of them suits a thing that is running
 * now, and this is the second set. It is **not a second cache**: a tick is
 * whatever the caller hands it, and `usePoll` hands it the TanStack query's
 * own refetch, so the answer lands under the query's key like any other.
 *
 * A class rather than a hook, on `RealtimeConnection`'s terms: it has a
 * lifecycle — start, pause while hidden, resume, stop — and its clock and its
 * visibility are injected, so a test drives forty minutes of backoff without
 * waiting for any of it.
 */
import { isAppError } from "./app-error.ts";

export interface PollPolicy {
  /** The first wait between asks. */
  intervalMs: number;
  /** Each wait is the last one times this, so a long job is asked less often. */
  backoff: number;
  /** No wait is longer than this. */
  ceilingMs: number;
  /**
   * After this long without settling, stop and say so rather than ask for ever.
   * Wall-clock, from `start`: the work goes on while a tab is hidden, and so
   * does the time it is taking.
   */
  giveUpAfterMs: number;
}

/**
 * Two seconds, growing by half each time to thirty, for up to an hour.
 *
 * Two seconds is the fastest a person watching a status reads a change as
 * *live*; faster only costs the backend. Thirty is where a job that has run for
 * ten minutes is still asked twice a minute, which is often enough that
 * finishing is noticed before anybody wonders. Past an hour, the job has
 * stopped being something to watch and become something to investigate.
 */
export const DEFAULT_POLL_POLICY: PollPolicy = {
  intervalMs: 2_000,
  backoff: 1.5,
  ceilingMs: 30_000,
  giveUpAfterMs: 60 * 60_000,
};

/** The wait before ask number `attempt + 1`, where the first wait is attempt 0. */
export function pollDelay(attempt: number, policy: PollPolicy = DEFAULT_POLL_POLICY): number {
  return Math.round(Math.min(policy.intervalMs * policy.backoff ** attempt, policy.ceilingMs));
}

/**
 * Where a poll has got to.
 *
 * `settled` is the predicate saying *finished* — which includes finished
 * badly, because a FAILED export is as final as a READY one and the caller's
 * data says which. `failed` is the **request** failing on its merits, a 4xx:
 * asking again cannot change that answer. `gave-up` is the ceiling on time.
 */
export type PollStatus = "idle" | "polling" | "paused" | "settled" | "failed" | "gave-up";

/** Whether the page is on screen, and a way to hear when that changes. */
export interface Visibility {
  hidden: () => boolean;
  subscribe: (listener: () => void) => () => void;
}

/** The document's own visibility; always visible where there is no document. */
export const documentVisibility: Visibility = {
  hidden: () => typeof document !== "undefined" && document.visibilityState === "hidden",
  subscribe: (listener) => {
    if (typeof document === "undefined") return () => {};
    document.addEventListener("visibilitychange", listener);
    return () => document.removeEventListener("visibilitychange", listener);
  },
};

export interface PollerOptions<T> {
  /** Ask once. Resolves with the answer, or rejects with an `AppError`. */
  tick: () => Promise<T>;
  /** Whether this answer means the work has finished, well or badly. */
  settled: (value: T) => boolean;
  onStatus?: (status: PollStatus) => void;
  policy?: PollPolicy;
  /** Injected in tests; the real one is `setTimeout`. */
  schedule?: (run: () => void, delay: number) => () => void;
  /** Injected in tests; the real one is `Date.now`. */
  now?: () => number;
  /** Injected in tests; the real one is the document's. */
  visibility?: Visibility;
}

const realSchedule = (run: () => void, delay: number) => {
  const id = setTimeout(run, delay);
  return () => clearTimeout(id);
};

/** A 4xx is the server's answer on the merits, and asking again cannot change it. */
function refusedOnItsMerits(error: unknown): boolean {
  return isAppError(error) && error.status >= 400 && error.status < 500;
}

export class Poller<T> {
  private readonly options: PollerOptions<T>;
  private readonly policy: PollPolicy;
  private readonly schedule: (run: () => void, delay: number) => () => void;
  private readonly now: () => number;
  private readonly visibility: Visibility;

  private currentStatus: PollStatus = "idle";
  private cancelTimer: (() => void) | null = null;
  private unsubscribe: (() => void) | null = null;
  private attempt = 0;
  private startedAt = 0;
  /**
   * Bumped by every `start` and `stop`, and carried by every tick, so an answer
   * that arrives after the poll it belonged to has ended is dropped rather than
   * scheduling a ghost — the leak a component that unmounts mid-request makes.
   */
  private generation = 0;
  private inFlight = false;

  constructor(options: PollerOptions<T>) {
    this.options = options;
    this.policy = options.policy ?? DEFAULT_POLL_POLICY;
    this.schedule = options.schedule ?? realSchedule;
    this.now = options.now ?? Date.now;
    this.visibility = options.visibility ?? documentVisibility;
  }

  get status(): PollStatus {
    return this.currentStatus;
  }

  /** Whether a wait is scheduled — for a test asking that nothing is left behind. */
  get pending(): boolean {
    return this.cancelTimer !== null;
  }

  start(): void {
    if (this.running) return;
    this.generation += 1;
    this.attempt = 0;
    this.startedAt = this.now();
    this.unsubscribe = this.visibility.subscribe(() => this.onVisibility());
    if (this.visibility.hidden()) {
      this.setStatus("paused");
      return;
    }
    this.setStatus("polling");
    void this.ask();
  }

  /** Stopped means torn down: the wait cancelled, the listener gone, a late answer ignored. */
  stop(): void {
    this.generation += 1;
    this.clearTimer();
    this.unsubscribe?.();
    this.unsubscribe = null;
    this.inFlight = false;
    if (this.running) this.setStatus("idle");
  }

  private get running(): boolean {
    return this.currentStatus === "polling" || this.currentStatus === "paused";
  }

  /**
   * Hidden stops the asking; shown asks at once and carries on.
   *
   * A hidden tab has nobody reading it, and asking a backend every two
   * seconds on behalf of nobody is the cost `LineBuffer` already refuses for
   * rendering. Coming back asks immediately rather than waiting out the rest of
   * a thirty-second backoff: the person has just looked.
   */
  private onVisibility(): void {
    if (!this.running) return;
    if (this.visibility.hidden()) {
      this.clearTimer();
      this.setStatus("paused");
      return;
    }
    if (this.currentStatus !== "paused") return;
    this.setStatus("polling");
    if (!this.inFlight) void this.ask();
  }

  private async ask(): Promise<void> {
    const generation = this.generation;
    this.inFlight = true;
    let value: T;
    try {
      value = await this.options.tick();
    } catch (error) {
      if (generation !== this.generation) return;
      this.inFlight = false;
      if (refusedOnItsMerits(error)) {
        this.finish("failed");
        return;
      }
      // Anything else — a dropped connection, a 5xx — is transient, and the
      // next ask is the retry, on the same backoff.
      this.next();
      return;
    }
    if (generation !== this.generation) return;
    this.inFlight = false;
    if (this.options.settled(value)) {
      this.finish("settled");
      return;
    }
    this.next();
  }

  private next(): void {
    if (this.currentStatus === "paused") return;
    const delay = pollDelay(this.attempt, this.policy);
    this.attempt += 1;
    if (this.now() - this.startedAt + delay > this.policy.giveUpAfterMs) {
      this.finish("gave-up");
      return;
    }
    this.cancelTimer = this.schedule(() => {
      this.cancelTimer = null;
      void this.ask();
    }, delay);
  }

  private finish(status: PollStatus): void {
    this.clearTimer();
    this.unsubscribe?.();
    this.unsubscribe = null;
    this.setStatus(status);
  }

  private clearTimer(): void {
    this.cancelTimer?.();
    this.cancelTimer = null;
  }

  private setStatus(status: PollStatus): void {
    if (this.currentStatus === status) return;
    this.currentStatus = status;
    this.options.onStatus?.(status);
  }
}
