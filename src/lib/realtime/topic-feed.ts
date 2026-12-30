/**
 * What happens on a set of topics, as it happens, over one event stream.
 *
 * The stream comes through the panel's own server like every other read, so the
 * browser holds no credential and opens nothing to the backend. It is read with
 * `fetch` and not `EventSource`, which can send no header and says nothing of why it
 * failed: a server that has no stream has to be told apart from one that is away.
 *
 * It only ever makes a page quicker. Whoever uses it keeps asking, more slowly while
 * it is live, and is told when it is not.
 */

/** One event as it came: `rt.*` ones are the stream's own. */
export interface StreamEvent {
  id?: string;
  name: string;
  data: unknown;
}

/** Turns pieces of a stream into events. A piece may end anywhere, inside a line too. */
export function eventReader(): (piece: string) => StreamEvent[] {
  let rest = "";
  return (piece) => {
    rest = `${rest}${piece}`.replace(/\r\n?/g, "\n");
    const blocks = rest.split("\n\n");
    rest = blocks.pop() ?? "";
    return blocks.flatMap((block) => {
      let id: string | undefined;
      let name = "message";
      const data: string[] = [];
      for (const line of block.split("\n")) {
        const [, field, value = ""] = /^([^:]*):? ?(.*)$/.exec(line) ?? [];
        if (field === "id") id = value;
        else if (field === "event") name = value;
        else if (field === "data") data.push(value);
      }
      if (data.length === 0) return [];
      try {
        return [{ ...(id !== undefined && { id }), name, data: JSON.parse(data.join("\n")) }];
      } catch {
        return [];
      }
    });
  };
}

/** Something that happened on a topic. */
export interface TopicEvent {
  topic: string;
  name: string;
  data: unknown;
}

export interface TopicFeedOptions {
  /** Opens the stream; `null` where there is nothing to open one with. */
  open: (cursor: string | undefined, signal: AbortSignal) => Promise<Response | null>;
  onEvent: (event: TopicEvent) => void;
  /** What is held of a topic cannot be continued: read it again. */
  onReset?: (topic: string) => void;
  onLive?: (live: boolean) => void;
  /** The session ran out. The next attempt waits for this. */
  renew?: () => Promise<unknown>;
  /** Injected in tests, so nobody waits for a reconnect. */
  schedule?: (run: () => void, delay: number) => () => void;
}

const FIRST_DELAY_MS = 1_000;
const LONGEST_DELAY_MS = 60_000;
/** The server says it is there every fifteen seconds: three missed is a dead stream. */
const SILENCE_MS = 45_000;

const later = (run: () => void, delay: number) => {
  const timer = setTimeout(run, delay);
  return () => clearTimeout(timer);
};
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

export class TopicFeed {
  private readonly options: TopicFeedOptions;
  private aborter: AbortController | null = null;
  private cancel: (() => void) | null = null;
  private cursor: string | undefined;
  private failures = 0;
  private live = false;
  /** Asked by the server to come back after this long. */
  private retryMs: number | null = null;

  constructor(options: TopicFeedOptions) {
    this.options = options;
  }

  start(): void {
    if (this.aborter) return;
    this.aborter = new AbortController();
    void this.run(this.aborter.signal);
  }

  /** The place in the stream is kept, so starting again misses nothing. */
  stop(): void {
    this.aborter?.abort();
    this.aborter = null;
    this.cancel?.();
    this.cancel = null;
    this.say(false);
  }

  private say(live: boolean): void {
    if (this.live === live) return;
    this.live = live;
    this.options.onLive?.(live);
  }

  private again(signal: AbortSignal, delay: number): void {
    if (signal.aborted) return;
    this.cancel = (this.options.schedule ?? later)(() => void this.run(signal), delay);
  }

  private backoff(): number {
    const window = Math.min(FIRST_DELAY_MS * 2 ** this.failures, LONGEST_DELAY_MS);
    this.failures += 1;
    // Spread, so that every page does not come back to a restarted server at once.
    return Math.round(window / 2 + (Math.random() * window) / 2);
  }

  private async run(signal: AbortSignal): Promise<void> {
    this.retryMs = null;
    let response: Response | null;
    try {
      response = await this.options.open(this.cursor, signal);
    } catch {
      this.again(signal, this.backoff());
      return;
    }
    if (signal.aborted) return;
    if (response === null) return;
    if (!response.ok) {
      const { status } = response;
      const wait = Number(response.headers.get("retry-after")) * 1000;
      if (status === 401 && this.failures < 3) {
        await this.options.renew?.().catch(() => undefined);
        this.again(signal, this.backoff());
      } else if (status === 429 || status >= 500) {
        this.again(signal, Math.max(wait || 0, this.backoff()));
      }
      // Anything else is an answer: there is no stream here for this operator.
      return;
    }
    if (!/^text\/event-stream\b/i.test(response.headers.get("content-type") ?? "")) return;
    if (!response.body) return;

    const reader = response.body.getReader();
    await this.read(reader, signal);
    this.say(false);
    void reader.cancel().catch(() => undefined);
    this.again(signal, this.retryMs ?? this.backoff());
  }

  private async read(
    reader: ReadableStreamDefaultReader<Uint8Array>,
    signal: AbortSignal,
  ): Promise<void> {
    const text = new TextDecoder();
    const events = eventReader();
    for (;;) {
      let silent: () => void = () => {};
      const silence = new Promise<null>((resolve) => {
        silent = later(() => resolve(null), SILENCE_MS);
      });
      try {
        const piece = await Promise.race([reader.read(), silence]);
        if (piece === null || piece.done || signal.aborted) return;
        for (const event of events(text.decode(piece.value, { stream: true })))
          if (!this.take(event)) return;
      } catch {
        return;
      } finally {
        silent();
      }
    }
  }

  /** `false` once the stream has said it is over. */
  private take({ id, name, data }: StreamEvent): boolean {
    const said = isRecord(data) ? data : {};
    const topic = typeof said.topic === "string" ? said.topic : "";
    switch (name) {
      case "rt.subscribed":
        this.failures = 0;
        this.say(true);
        return true;
      case "rt.reset":
        this.options.onReset?.(topic);
        return true;
      case "rt.shutdown":
        this.retryMs = typeof said.retryMs === "number" ? said.retryMs : null;
        return true;
      case "rt.reauth":
      case "rt.lagging":
        return false;
      default:
        if (name.startsWith("rt.")) return true;
        if (id !== undefined) this.cursor = id;
        this.options.onEvent({ topic, name, data: said.data });
        return true;
    }
  }
}
