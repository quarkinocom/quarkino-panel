"use client";

import { useTranslations } from "next-intl";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { RelativeTime } from "@/components/ui/relative-time";
import { StatusChip, type StatusTone } from "@/components/ui/status-chip";
import { isAppError } from "@/lib/api/app-error";
import { cn } from "@/lib/cn";

/**
 * What a check answered. Quarkino's `verify` and `test` return exactly this —
 * `{ ok, error }`. A backend that answers a bare 200 or an error gets a fork's
 * adapter, which turns it into the same two halves.
 */
export type Verdict = { ok: true; detail?: string } | { ok: false; reason: string };

/** What is on screen: nothing yet, or the last answer and when it came. */
export type VerdictResult =
  | { kind: "passed"; detail?: string; at: number }
  | { kind: "failed"; reason: string; at: number }
  /** The check never got an answer — not the same sentence as a server saying *failed*. */
  | { kind: "unreached"; message: string; at: number };

const TONE: Record<VerdictResult["kind"], StatusTone> = {
  passed: "success",
  failed: "danger",
  unreached: "warning",
};

export interface VerdictActionProps {
  /** What the button says: *Test the connection*, *Send a test to yourself*. */
  label: string;
  /** Runs the check. A rejection means it never answered, and is drawn as that. */
  run: (signal: AbortSignal) => Promise<Verdict>;
  className?: string;
}

/**
 * A check whose answer is a verdict, kept on screen with its reason.
 *
 * **Not a toast.** A failure the operator can no longer read is a failure they
 * cannot act on, so the result stays under the button until the next run
 * replaces it — and during that run the previous one stays too, because the
 * last thing known is still the last thing known. Not `StatusReadout` either,
 * whose reason is inside a panel that closes.
 *
 * The answer lands in a live region that is always present, so it is heard
 * wherever focus went while the check ran.
 */
export function VerdictAction({ label, run, className }: VerdictActionProps) {
  const t = useTranslations("ui.verdict");
  const [running, setRunning] = React.useState(false);
  const [result, setResult] = React.useState<VerdictResult | null>(null);
  const inFlight = React.useRef<AbortController | null>(null);

  React.useEffect(() => () => inFlight.current?.abort(), []);

  const check = async () => {
    inFlight.current?.abort();
    const controller = new AbortController();
    inFlight.current = controller;
    setRunning(true);
    let next: VerdictResult;
    try {
      const verdict = await run(controller.signal);
      next = verdict.ok
        ? { kind: "passed", detail: verdict.detail, at: Date.now() }
        : { kind: "failed", reason: verdict.reason, at: Date.now() };
    } catch (error) {
      next = {
        kind: "unreached",
        message: isAppError(error) && error.message !== "" ? error.message : t("unreached-generic"),
        at: Date.now(),
      };
    }
    if (controller.signal.aborted) return;
    setRunning(false);
    setResult(next);
  };

  return (
    <VerdictView
      label={label}
      running={running}
      result={result}
      onRun={() => void check()}
      className={className}
    />
  );
}

/**
 * What `VerdictAction` draws, with no check of its own — so the catalogue can
 * show a passed, a failed and an unreached answer without a server.
 */
export function VerdictView({
  label,
  running,
  result,
  onRun,
  className,
}: {
  label: string;
  running: boolean;
  result: VerdictResult | null;
  onRun: () => void;
  className?: string;
}) {
  const t = useTranslations("ui.verdict");
  const text =
    result?.kind === "failed"
      ? result.reason
      : result?.kind === "unreached"
        ? result.message
        : result?.detail;

  return (
    <div className={cn("flex min-w-0 flex-col items-start gap-2", className)}>
      <Button type="button" variant="outline" size="sm" loading={running} onClick={onRun}>
        {label}
      </Button>
      <div role="status" className="min-w-0">
        {result && (
          <p className="text-theme-sm flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
            <StatusChip tone={TONE[result.kind]}>{t(result.kind)}</StatusChip>
            {text && (
              // The server's words, in whatever script they came in.
              <span dir="auto" className="text-foreground min-w-0 wrap-anywhere">
                {text}
              </span>
            )}
            <span className="text-foreground-subtle">
              <RelativeTime value={result.at} />
            </span>
          </p>
        )}
      </div>
    </div>
  );
}
