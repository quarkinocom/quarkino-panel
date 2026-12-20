/**
 * The token-then-connect pattern, without knowing what it is connecting to.
 *
 * Streams such as logs and consoles can share one
 * shape: ask for a **one-shot token**, then open a socket. The connection
 * lifecycle is the same for all of them even though the viewers
 * are not — which is why the base owns this and the viewers stay in the fork.
 *
 * It never sees a token. The caller's `resolve` returns a **URL, already
 * assembled**, because backends assemble it two different ways: some give a full
 * WebSocket URL with the token in it, and others the URL with the token
 * beside it. A primitive that assumed
 * either would be wrong half the time, in the direction that puts a token
 * somewhere it should not be.
 *
 * The URL is also never stored. It lives in a local variable inside one connect
 * call and nowhere else — React state is visible in devtools and serialises
 * into an error report, which is exactly the "never retained" the security
 * rule means.
 */

export type ConnectionStatus =
  "idle" | "connecting" | "open" | "reconnecting" | "closed" | "failed";

/** The slice of `WebSocket` this uses, so a test can be one without a network. */
export interface SocketLike {
  send?: (data: string) => void;
  close: () => void;
  onopen: ((event: unknown) => void) | null;
  onmessage: ((event: { data: unknown }) => void) | null;
  onerror: ((event: unknown) => void) | null;
  onclose: ((event: unknown) => void) | null;
}

export interface RealtimeOptions {
  /**
   * Fetch a fresh token and return the URL to connect to.
   *
   * Called on **every** attempt, including every reconnect. One-shot means one
   * shot: reusing a token is both broken and a security finding, and caching
   * the URL is caching the token inside it.
   */
  resolve: (signal: AbortSignal) => Promise<string>;
  onMessage: (data: string) => void;
  onStatus?: (status: ConnectionStatus) => void;
  /** After this many consecutive failures the connection gives up and says so. */
  maxAttempts?: number;
  /** Injected in tests; the real one is a `WebSocket`. */
  socketFactory?: (url: string) => SocketLike;
  /** Injected in tests, so backoff can be verified without waiting for it. */
  schedule?: (run: () => void, delay: number) => () => void;
}

const BASE_DELAY_MS = 500;
const MAX_DELAY_MS = 15_000;
const DEFAULT_MAX_ATTEMPTS = 6;

/**
 * Exponential backoff with jitter.
 *
 * The jitter is not decoration. When a gateway restarts, every open panel
 * reconnects on the same schedule and arrives together — the retry storm that
 * keeps the thing down. Spreading each client's delay is what stops a recovery
 * from becoming a second outage.
 */
export function backoffDelay(attempt: number, random = Math.random): number {
  const exponential = Math.min(BASE_DELAY_MS * 2 ** attempt, MAX_DELAY_MS);
  // Full jitter over the window, floored so a retry is never immediate.
  return Math.round(BASE_DELAY_MS + random() * (exponential - BASE_DELAY_MS));
}

/**
 * One connection, with its own lifecycle.
 *
 * Not a hook: the window system suspends and resumes it, and a viewer holds
 * one across renders. A class with `start` / `suspend` / `resume` / `stop` is
 * what that shape actually is, and pretending otherwise would mean an effect
 * whose dependencies decide when a socket opens.
 */
export class RealtimeConnection {
  private socket: SocketLike | null = null;
  private aborter: AbortController | null = null;
  private cancelTimer: (() => void) | null = null;
  private attempt = 0;
  private stopped = true;
  private suspended = false;
  private currentStatus: ConnectionStatus = "idle";

  // Declared and assigned rather than a parameter property: Node's type
  // stripping cannot emit one, and this module is imported by its tests.
  private readonly options: RealtimeOptions;

  constructor(options: RealtimeOptions) {
    this.options = options;
  }

  get status(): ConnectionStatus {
    return this.currentStatus;
  }

  start(): void {
    if (!this.stopped) return;
    this.stopped = false;
    this.attempt = 0;
    void this.connect();
  }

  /**
   * Minimised, or the tab is hidden.
   *
   * The socket closes rather than idling: a suspended stream that keeps its
   * connection is four connections nobody is reading, which is the cost this
   * whole lifecycle exists to control. Resuming asks for a fresh token, which
   * it would have to anyway.
   */
  suspend(): void {
    if (this.stopped || this.suspended) return;
    this.suspended = true;
    this.teardown();
    this.setStatus("closed");
  }

  resume(): void {
    if (this.stopped || !this.suspended) return;
    this.suspended = false;
    this.attempt = 0;
    void this.connect();
  }

  /** Closed means torn down: socket closed, listeners detached, retry cancelled. */
  stop(): void {
    this.stopped = true;
    this.suspended = false;
    this.teardown();
    this.setStatus("closed");
  }

  private setStatus(status: ConnectionStatus): void {
    if (this.currentStatus === status) return;
    this.currentStatus = status;
    this.options.onStatus?.(status);
  }

  private teardown(): void {
    this.cancelTimer?.();
    this.cancelTimer = null;
    this.aborter?.abort();
    this.aborter = null;
    if (this.socket) {
      // Detached before closing, or the close handler schedules a reconnect
      // for a connection that was deliberately torn down.
      this.socket.onopen = null;
      this.socket.onmessage = null;
      this.socket.onerror = null;
      this.socket.onclose = null;
      this.socket.close();
      this.socket = null;
    }
  }

  private async connect(): Promise<void> {
    if (this.stopped || this.suspended) return;
    this.setStatus(this.attempt === 0 ? "connecting" : "reconnecting");

    const aborter = new AbortController();
    this.aborter = aborter;

    let url: string;
    try {
      // A fresh token every time, and the URL never leaves this scope.
      url = await this.options.resolve(aborter.signal);
    } catch {
      this.retry();
      return;
    }
    if (this.stopped || this.suspended || aborter.signal.aborted) return;

    const factory =
      this.options.socketFactory ?? ((target: string) => new WebSocket(target) as SocketLike);
    const socket = factory(url);
    this.socket = socket;

    socket.onopen = () => {
      this.attempt = 0;
      this.setStatus("open");
    };
    socket.onmessage = (event) => {
      if (typeof event.data === "string") this.options.onMessage(event.data);
    };
    socket.onerror = () => {
      // A socket error is always followed by a close; retrying here as well
      // would open two connections for one failure.
    };
    socket.onclose = () => {
      this.socket = null;
      if (this.stopped || this.suspended) return;
      this.retry();
    };
  }

  private retry(): void {
    this.attempt += 1;
    const limit = this.options.maxAttempts ?? DEFAULT_MAX_ATTEMPTS;
    if (this.attempt >= limit) {
      // Says so rather than retrying forever. A spinner that never resolves
      // tells an operator nothing they can act on.
      this.setStatus("failed");
      return;
    }
    this.setStatus("reconnecting");
    const schedule =
      this.options.schedule ??
      ((run: () => void, delay: number) => {
        const timer = setTimeout(run, delay);
        return () => clearTimeout(timer);
      });
    this.cancelTimer = schedule(() => void this.connect(), backoffDelay(this.attempt));
  }
}
