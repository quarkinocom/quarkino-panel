/**
 * One refresh, however many requests noticed the 401.
 *
 * The failure this exists to prevent is a refresh storm. An operator's token
 * expires while a dashboard with nine widgets is on screen; nine requests come
 * back 401 within the same tick; nine refreshes go out. With rotation — which
 * Quarkino's spec says it does, *"rotation with theft detection"* — the first
 * refresh invalidates the token the other eight are still holding, so eight of
 * them fail, and a backend watching for reuse of a rotated refresh token sees
 * exactly what a stolen-token attack looks like. The panel can log the operator
 * out for being too busy.
 *
 * The fix is a single in-flight promise that every caller awaits. It is small,
 * and it is the reason this file exists on its own rather than inside the
 * transport: it is the piece worth testing directly.
 */
import type { AppError } from "../app-error.ts";

export type RefreshFn = () => Promise<void>;

export interface RefreshCoordinatorOptions {
  refresh: RefreshFn;
  /** Called when a refresh is refused, or when a retried request 401s again. */
  onSessionEnded: (error: AppError) => void;
  /** Injectable for tests, the way `RealtimeConnection` takes its scheduler. */
  now?: () => number;
}

export class RefreshCoordinator {
  private readonly refresh: RefreshFn;
  private readonly onSessionEnded: (error: AppError) => void;
  /** The refresh currently in flight, shared by everyone who asked for one. */
  private inFlight: Promise<void> | null = null;
  /** Set once the session is gone, so nothing keeps trying. */
  private ended = false;
  /**
   * The refresh endpoint said *not yet*: the refusal, and the instant
   * before which nobody asks again. A 429 is not a failed refresh — it says
   * nothing about the credential — so it neither ends the session nor lets the
   * next 401 send another request the server has already refused in advance.
   */
  private held: { error: AppError; until: number } | null = null;
  /** Why the last refresh got no verdict on the session, if it did not. */
  private interrupted: AppError | null = null;
  private readonly now: () => number;

  constructor(options: RefreshCoordinatorOptions) {
    this.refresh = options.refresh;
    this.onSessionEnded = options.onSessionEnded;
    this.now = options.now ?? Date.now;
  }

  get refreshInFlight(): boolean {
    return this.inFlight !== null;
  }

  get sessionEnded(): boolean {
    return this.ended;
  }

  /**
   * Ask for a refresh; get the one already running if there is one.
   *
   * Resolves `true` if the caller may retry, `false` if the session is over.
   * Never throws: a caller in the middle of handling one failure should not
   * have to handle a second one from the recovery path.
   */
  async ensureFreshSession(): Promise<boolean> {
    if (this.ended) return false;
    if (this.backoff()) return false;

    if (!this.inFlight) {
      // Assigned before the first `await` so a caller arriving in the same tick
      // sees it. This is the whole mechanism; getting the order wrong here is
      // how a "coordinator" ends up coordinating nothing.
      this.inFlight = this.run();
    }

    try {
      await this.inFlight;
      return !this.ended;
    } catch {
      return false;
    }
  }

  private async run(): Promise<void> {
    this.interrupted = null;
    try {
      await this.refresh();
      this.held = null;
    } catch (cause) {
      const error = cause as AppError;
      if (!isFinalRefusal(error?.status)) {
        // No verdict on the session: throttled, a backend restarting, a train
        // in a tunnel. The credential may be perfectly good, so the operator
        // is not signed out over it and the next 401 may ask again — unless
        // the server said when, and then not before.
        this.interrupted = error;
        if (error?.status === 429 && typeof error.retryAfterSeconds === "number") {
          this.held = { error, until: this.now() + error.retryAfterSeconds * 1000 };
        }
        throw cause;
      }
      this.ended = true;
      this.onSessionEnded(error);
      throw cause;
    } finally {
      this.inFlight = null;
    }
  }

  /**
   * The refusal a request should answer with while the refresh endpoint has
   * asked to be left alone, its wait counted down to what is left; or nothing,
   * once the time is up.
   */
  backoff(): AppError | null {
    if (!this.held) return null;
    const left = Math.ceil((this.held.until - this.now()) / 1000);
    if (left <= 0) {
      this.held = null;
      return null;
    }
    return { ...this.held.error, retryAfterSeconds: left };
  }

  /**
   * What a request should answer with when the refresh got no verdict: the
   * wait if there is one, else whatever stopped it. Nothing when the session
   * is over, because then the request's own 401 is the truth.
   */
  refusal(): AppError | null {
    return this.ended ? null : (this.backoff() ?? this.interrupted);
  }

  /**
   * A retried request came back 401 again.
   *
   * `security-review`: *"One refresh attempt per 401; a second 401 routes to
   * login. Never loop."* This is the second 401 — the refresh appeared to work
   * and the new token was still refused, which means the session is genuinely
   * over and trying again would be an infinite loop with a spinner on top.
   */
  endSession(error: AppError): void {
    if (this.ended) return;
    this.ended = true;
    this.onSessionEnded(error);
  }

  /** After a successful sign-in, the coordinator is usable again. */
  reset(): void {
    this.ended = false;
    this.inFlight = null;
    this.held = null;
    this.interrupted = null;
  }
}

/**
 * Whether a refused refresh is a verdict on the credential. A 401 or a 403 is;
 * a 429, a 5xx and an answer that never came are not. Asked on both sides of
 * the wire: the browser ends the session on it, and the panel's server clears
 * the cookies on it, and the two must not disagree.
 */
export function isFinalRefusal(status: number | undefined): boolean {
  return status === 401 || status === 403;
}
