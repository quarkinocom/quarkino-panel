import * as React from "react";
import { sampleLogLines } from "@/catalog/fixtures";
import { LogTail } from "@/components/ui/log-tail";
import type { SocketLike } from "@/lib/realtime/connection";
import { is, type CatalogRenderer, type RenderArgs } from "../cell-kit";

/**
 * The cap the `overflow` cell runs against, and the size of the first burst.
 *
 * One constant for both, because the drop counter only exists while
 * `dropped > 0` and the first burst is what makes that true. Six lines every
 * 400ms took **four messages** to pass a cap of twenty, so for the first 1.5
 * seconds the cell named `overflow` was a viewer that had not overflowed —
 * and `e2e/visual.spec.ts` caught the page mid-fill: the counter was absent
 * from one committed baseline of the four and present in the other three,
 * which makes a baseline a record of how loaded the machine was.
 *
 * Overflowing on the *first* message settles it in both places at once: a
 * reader who opens the page sees the state the cell is named for, and the gate
 * measures the same thing every run.
 */
const OVERFLOW_CAPACITY = 20;

/**
 * Why the `error` cell gives up on the first refusal.
 *
 * A refused token is retried on the primitive's jittered backoff, and only the
 * sixth refusal is `failed`. So the cell drew the **warning** chip for the
 * first `2.5` to `30` seconds and the **danger** chip after — measured in a
 * browser on an idle machine, crossing at `8,174ms` on one load and
 * `17,775ms` on the next, which is the jitter rather than the load.
 *
 * That is one cell demonstrating two states on a clock nobody can see. It
 * failed the visual gate on `main` at random, in both halves, because the run
 * photographed whichever chip the draw had landed on.
 *
 * The retry policy itself is untouched — the jitter is what stops a gateway
 * restart becoming a second outage, and it is right. What changes is that this
 * cell asks for one attempt, so the state it is named for is the state it is
 * in from the first frame. It is `OVERFLOW_CAPACITY`'s bargain one state over:
 * a reader who opens the page sees the state the cell is named for, and the
 * gate measures the same thing every run.
 */
const ERROR_ATTEMPTS = 1;

/**
 * `LogTail` in the catalogue, over a socket that never leaves the page.
 *
 * The fake socket is the point rather than a shortcut: the connection
 * primitive takes its socket from a factory for exactly this reason, so a
 * viewer can be looked at — and tested — without a gateway, a token endpoint
 * or a network.
 */
function LogTailCell({ state }: RenderArgs) {
  const resolve = React.useCallback(async () => {
    // The `error` cell has no token to give, which is what puts the connection
    // into its failed state.
    if (is(state, "error")) throw new Error("no token");
    return "wss://example.invalid/stream";
  }, [state]);

  /**
   * A socket that emits into the page and never touches a network.
   *
   * `loading` keeps it silent so the connecting state is visible; `overflow`
   * pours more than the whole cap in on the first message, so the drop counter
   * has something to report from the moment the socket opens.
   */
  const socketFactory = React.useCallback(
    (url: string) => {
      void url;
      let timer: ReturnType<typeof setInterval> | undefined;
      const socket: SocketLike = {
        close: () => clearInterval(timer),
        onopen: null,
        onmessage: null,
        onerror: null,
        onclose: null,
      };
      setTimeout(() => {
        if (is(state, "loading")) return;
        socket.onopen?.({});
        let n = 0;
        timer = setInterval(() => {
          const burst = is(state, "overflow") ? OVERFLOW_CAPACITY + 6 : 1;
          const lines = Array.from(
            { length: burst },
            () => sampleLogLines[n++ % sampleLogLines.length],
          );
          socket.onmessage?.({ data: lines.join("\n") });
        }, 400);
      }, 300);
      return socket;
    },
    [state],
  );

  return (
    <div className="h-64 w-full">
      <LogTail
        resolve={resolve}
        socketFactory={socketFactory}
        label="stream"
        suspended={is(state, "disabled")}
        capacity={is(state, "overflow") ? OVERFLOW_CAPACITY : 5000}
        maxAttempts={is(state, "error") ? ERROR_ATTEMPTS : undefined}
      />
    </div>
  );
}

export const logTailCell: CatalogRenderer = (args) => <LogTailCell {...args} />;
