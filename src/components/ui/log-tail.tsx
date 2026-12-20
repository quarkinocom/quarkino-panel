"use client";

import { useLocale, useTranslations } from "next-intl";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { CopyButton } from "@/components/ui/copy-button";
import { Input } from "@/components/ui/input";
import { StatusChip, type StatusTone } from "@/components/ui/status-chip";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/cn";
import { LineBuffer, searchLines, type BufferedLine } from "@/lib/realtime/buffer";
import {
  RealtimeConnection,
  type ConnectionStatus,
  type RealtimeOptions,
} from "@/lib/realtime/connection";

export interface LogTailProps extends Omit<React.ComponentPropsWithoutRef<"div">, "children"> {
  /**
   * Fetches a fresh token and returns the URL to connect to.
   *
   * Called on every attempt, including every reconnect — one-shot means one
   * shot. The assembly is the caller's because backends do it two ways: some put
   * the token inside `connectionUrl`, others beside it. The base never sees a token.
   */
  resolve: (signal: AbortSignal) => Promise<string>;
  /** Names the stream for a screen reader. Already translated, or a machine's name. */
  label: string;
  /**
   * True while the window holding this is minimised, or the tab is hidden.
   *
   * A flag rather than an action, because only this knows that a log tail may
   * drop messages while a terminal session may not. `useWindowManager()`
   * supplies it.
   */
  suspended?: boolean;
  /** Lines retained. Four unbounded log views will eat the tab. */
  capacity?: number;
  /**
   * Consecutive failures before the connection gives up and says so.
   *
   * The default is the primitive's six, on a jittered backoff, and that is
   * what a real gateway restart needs. It is a prop because `LogTail` is the
   * only thing in the base that builds a `RealtimeConnection`, so without one
   * the give-up policy is unreachable — a fork wanting a shorter one would
   * have to fork the viewer. Read **once**, when the connection is built, the
   * way `capacity` is: changing it later does not rebuild the socket.
   */
  maxAttempts?: number;
  /**
   * Where the socket comes from. The real one by default.
   *
   * The same seam `Transport` has, for the same reason `data-layer` gives:
   * the panel must be demoable and testable against something that is not
   * running. There is no WebSocket server anywhere in the base, so without
   * this the only way to look at a connected log view would be to have a
   * backend — and every connection state below `open` would be the only one
   * anybody ever saw.
   */
  socketFactory?: RealtimeOptions["socketFactory"];
}

const DEFAULT_CAPACITY = 5_000;

const TONES: Record<ConnectionStatus, StatusTone> = {
  idle: "neutral",
  connecting: "progress",
  open: "success",
  reconnecting: "warning",
  closed: "neutral",
  failed: "danger",
};

/**
 * A live log, followed or searched.
 *
 * The one viewer the base can own: a build log, a process's output and a queue's
 * trace are the same thing to a reader, and none of them is named here. A
 * terminal or a remote-screen canvas is a fork component — what is shared is the
 * connection underneath, and that lives in `src/lib/realtime/`.
 *
 * **DOM writes batch per frame, never per message.** A stream at a few hundred
 * lines a second rendering once per line is how a log view becomes a freeze,
 * and `performance-budget` names it directly.
 */
export function LogTail({
  resolve,
  label,
  suspended = false,
  capacity = DEFAULT_CAPACITY,
  maxAttempts,
  socketFactory,
  className,
  ...props
}: LogTailProps) {
  const t = useTranslations("logs");
  const locale = useLocale();

  const buffer = React.useRef(new LineBuffer(capacity));
  const frame = React.useRef<number | null>(null);

  const [lines, setLines] = React.useState<readonly BufferedLine[]>([]);
  // State rather than a read of the buffer during render: the count changes
  // when lines are dropped, and a ref read would not re-render to say so.
  const [dropped, setDropped] = React.useState(0);
  const [status, setStatus] = React.useState<ConnectionStatus>("idle");
  const [following, setFollowing] = React.useState(true);
  const [query, setQuery] = React.useState("");

  const viewport = React.useRef<HTMLDivElement>(null);

  /**
   * One connection for the life of the component.
   *
   * `resolve` is read through a ref so a caller writing it inline — which
   * every caller does — cannot tear down and rebuild the socket on every
   * render. That is the same trap the table's selection callback fell into,
   * and here it would mean a new token per keystroke.
   */
  const latestResolve = React.useRef(resolve);
  const latestFactory = React.useRef(socketFactory);
  const latestMaxAttempts = React.useRef(maxAttempts);
  React.useEffect(() => {
    latestResolve.current = resolve;
    latestFactory.current = socketFactory;
    latestMaxAttempts.current = maxAttempts;
  });

  const connectionRef = React.useRef<RealtimeConnection | null>(null);

  React.useEffect(() => {
    const connection = new RealtimeConnection({
      resolve: (signal) => latestResolve.current(signal),
      socketFactory: latestFactory.current,
      maxAttempts: latestMaxAttempts.current,
      onStatus: setStatus,
      onMessage: (data) => {
        // Into the capped buffer **immediately**, and only the *render* waits
        // for a frame.
        //
        // The obvious version queues the lines and pushes them in the frame
        // callback, which is unbounded by anything: a hidden tab does not run
        // `requestAnimationFrame` at all, so that queue grows for as long as
        // the operator is looking elsewhere — the exact leak the buffer cap
        // exists to prevent, moved one step earlier. Found by watching a log
        // view in a hidden pane report zero lines while the stream ran.
        buffer.current.push(data.split("\n").filter(Boolean));
        if (frame.current !== null) return;
        // Coalesced onto one frame: everything that arrived between paints
        // lands in a single state update. A stream at a few hundred lines a
        // second rendering once per line is how a log view becomes a freeze.
        frame.current = requestAnimationFrame(() => {
          frame.current = null;
          setLines([...buffer.current.all()]);
          setDropped(buffer.current.droppedCount());
        });
      },
    });
    connectionRef.current = connection;
    connection.start();
    return () => {
      connection.stop();
      connectionRef.current = null;
      if (frame.current !== null) cancelAnimationFrame(frame.current);
      frame.current = null;
    };
  }, []);

  // The suspend signal is a prop, so the effect that acts on it is the only
  // place that decides what suspension means for *this* viewer: stop reading.
  // A terminal session would decide differently, which is why the window
  // system reports the state rather than acting on it.
  React.useEffect(() => {
    connectionRef.current?.[suspended ? "suspend" : "resume"]();
  }, [suspended]);

  const shown = React.useMemo(() => searchLines(lines, query), [lines, query]);

  // Follow the tail, unless the operator scrolled away to read something.
  React.useEffect(() => {
    if (!following) return;
    const element = viewport.current;
    if (element) element.scrollTop = element.scrollHeight;
  }, [shown, following]);

  return (
    <div {...props} className={cn("flex h-full min-h-0 flex-col gap-2", className)}>
      <div className="flex flex-wrap items-center gap-2">
        <StatusChip tone={TONES[status]}>{t(`status-${status}`)}</StatusChip>

        <Input
          type="search"
          value={query}
          placeholder={t("search")}
          aria-label={t("search-in", { stream: label })}
          onChange={(event) => setQuery(event.target.value)}
          className="h-9 w-40"
        />

        <Button
          size="sm"
          variant={following ? "outline" : "ghost"}
          aria-pressed={following}
          onClick={() => setFollowing((current) => !current)}
        >
          {following ? t("pause") : t("follow")}
        </Button>

        {/* The value is read at the moment of the press: a log is still
            arriving, and the lines that were on screen when this rendered are
            not the ones an operator means by "copy". */}
        <CopyButton
          size="sm"
          variant="ghost"
          value={() => shown.map((line) => line.text).join("\n")}
          copiedLabel={t("copied")}
        >
          {t("copy")}
        </CopyButton>

        {dropped > 0 && (
          // Said rather than hidden. A capped buffer that silently forgets is
          // a log an operator will draw the wrong conclusion from.
          <span className="text-theme-xs text-foreground-subtle tabular-nums">
            {t("dropped", { count: dropped })}
          </span>
        )}
      </div>

      <div
        ref={viewport}
        // Scrolling away is how an operator says "stop moving, I am reading".
        onScroll={(event) => {
          const element = event.currentTarget;
          const atBottom = element.scrollHeight - element.scrollTop - element.clientHeight < 24;
          setFollowing(atBottom);
        }}
        role="log"
        aria-label={label}
        // Not `aria-live`: a screen reader announcing every line of a stream at
        // two hundred a second is unusable. The status chip beside it is what
        // gets announced, which is the part that changes meaning.
        aria-live="off"
        // Latin output stays left-to-right inside a right-to-left panel, and is
        // isolated so a stray token cannot reorder the line around it.
        dir="ltr"
        // Focusable, because it scrolls and its content is not. A log a
        // keyboard user cannot scroll is a log they can read the last screen
        // of and no further.
        tabIndex={0}
        style={{ unicodeBidi: "isolate" }}
        className="border-border bg-surface-sunken text-theme-xs focus-visible:outline-ring rounded-panel min-h-0 flex-1 overflow-auto border p-2 font-mono focus-visible:outline-2 focus-visible:outline-offset-2"
      >
        {shown.map((line) => (
          <div key={line.seq} className="text-foreground-muted whitespace-pre-wrap">
            {line.text}
          </div>
        ))}
        {shown.length === 0 && (
          <p className="text-foreground-subtle p-2">{query ? t("no-matches") : t("waiting")}</p>
        )}
      </div>

      <p className="text-theme-xs text-foreground-subtle tabular-nums">
        {t("line-count", { count: shown.length })}
        {query && ` · ${formatNumber(lines.length, { locale })}`}
      </p>
    </div>
  );
}
