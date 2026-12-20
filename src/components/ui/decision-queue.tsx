"use client";

import { useLocale, useTranslations } from "next-intl";
import * as React from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  type Decision,
  type DecisionOutcome,
  type ItemStatus,
  isOpen,
  nextPending,
  type OutcomeValue,
  type ReasonProblem,
  reasonProblem,
  tally,
} from "@/components/ui/decision-queue-model";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { FormField } from "@/components/ui/form-field";
import { Heading, HeadingLevelProvider } from "@/components/ui/heading-level";
import { NumberValue } from "@/components/ui/number-value";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusToneGlyph, type StatusTone } from "@/components/ui/status-chip";
import { Textarea } from "@/components/ui/textarea";
import { type AppError, isAppError } from "@/lib/api/app-error";
import { cn } from "@/lib/cn";
import { formatList } from "@/lib/format";

export interface DecisionItem<V extends string = string> {
  id: string;
  /** What the item is called, in the list and as the heading. Server text. */
  title: string;
  /**
   * Decided before this sitting. Recertification lists decided items beside
   * open ones, and one arriving decided is counted, not offered again.
   */
  decided?: V;
}

export interface DecisionQueueProps<
  Os extends readonly DecisionOutcome[],
  I extends DecisionItem<OutcomeValue<Os>>,
> {
  /** Names the queue: its region and its progress bar. */
  label: string;
  /** The page of items the server answered. `undefined` while it is loading. */
  items: readonly I[] | undefined;
  /** The list could not be loaded. Drawn instead of the queue, with `onReload` as the retry. */
  error?: AppError | null;
  /** The server's count of the whole worklist, where it sends one. */
  total?: number;
  /** Declared with `defineOutcomes`, so a required reason reaches the resolver's type. */
  outcomes: Os;
  /** Sends one decision. A rejection is that item's failure, worded by the server. */
  decide: (decision: Decision<Os>, signal: AbortSignal) => Promise<unknown>;
  /** What the operator decides on, drawn by the caller: enough to decide without leaving. */
  renderItem: (item: I) => React.ReactNode;
  /** Ask the server again: the retry after an error, and *check for more* once the page is done. */
  onReload: () => void;
  className?: string;
}

const OUTCOME_BUTTON = { accept: "primary", refuse: "danger", neutral: "outline" } as const;

/**
 * A worklist of decisions, one item at a time.
 *
 * **It does not fetch**, on `DataTable`'s terms: items, the server's total and
 * a resolver come in, so one component runs against either backend, the
 * fixtures and a catalogue cell. **It hides nothing by capability** either —
 * the server scoped the list to what this operator may decide, and a refusal
 * of one decision is that item's failure, drawn with the server's words, never
 * a button that quietly was not there.
 *
 * The queue moves on as soon as a decision is sent: an operator deciding two
 * hundred items does not wait on each request. What failed stays in the list,
 * first, with a retry that sends the same outcome and reason again. *Skip* is
 * not a decision, and is counted apart from every outcome.
 */
export function DecisionQueue<
  const Os extends readonly DecisionOutcome[],
  I extends DecisionItem<OutcomeValue<Os>>,
>({
  label,
  items,
  error,
  total,
  outcomes,
  decide,
  renderItem,
  onReload,
  className,
}: DecisionQueueProps<Os, I>) {
  type V = OutcomeValue<Os>;
  const t = useTranslations("ui.decision");
  const locale = useLocale();
  const [statuses, setStatuses] = React.useState<Record<string, ItemStatus<V>>>({});
  const [chosen, setChosen] = React.useState<string | null>(null);
  const [reason, setReason] = React.useState("");
  const [problem, setProblem] = React.useState<ReasonProblem | null>(null);
  const [controllers] = React.useState(() => new Set<AbortController>());
  const itemHeading = React.useRef<HTMLHeadingElement>(null);
  const summaryHeading = React.useRef<HTMLHeadingElement>(null);
  const reasonField = React.useRef<HTMLTextAreaElement>(null);
  /** Set by a decision or a skip, so focus follows the queue and not every render. */
  const followFocus = React.useRef(false);
  const itemHeadingId = React.useId();

  // Leaving the screen cancels what is still in flight.
  React.useEffect(
    () => () => {
      for (const controller of controllers) controller.abort();
    },
    [controllers],
  );

  const list = React.useMemo(() => items ?? [], [items]);
  const byId = React.useMemo(() => new Map(list.map((item) => [item.id, item])), [list]);
  const order = React.useMemo(() => list.map((item) => item.id), [list]);
  const statusOf = React.useCallback(
    (id: string): ItemStatus<V> => {
      const own = statuses[id];
      if (own) return own;
      const decided = byId.get(id)?.decided;
      return decided === undefined ? { kind: "pending" } : { kind: "decided", outcome: decided };
    },
    [statuses, byId],
  );

  const current =
    chosen !== null && byId.has(chosen) && isOpen(statusOf(chosen))
      ? chosen
      : nextPending(order, statusOf, null);
  const item = current === null ? null : byId.get(current)!;

  // Focus follows the queue: the next item's heading, which also announces it,
  // or the summary once nothing is left.
  React.useEffect(() => {
    if (!followFocus.current) return;
    followFocus.current = false;
    (current === null ? summaryHeading : itemHeading).current?.focus();
  }, [current]);

  const send = (itemId: string, outcome: V, sent: string | undefined) => {
    setStatuses((before) => ({ ...before, [itemId]: { kind: "deciding", outcome, reason: sent } }));
    const controller = new AbortController();
    controllers.add(controller);
    const decision = { itemId, outcome, reason: sent } as Decision<Os>;
    decide(decision, controller.signal)
      .then(
        () => {
          if (controller.signal.aborted) return;
          setStatuses((before) => ({ ...before, [itemId]: { kind: "decided", outcome } }));
        },
        (failure: unknown) => {
          if (controller.signal.aborted) return;
          const message =
            isAppError(failure) && failure.message !== "" ? failure.message : t("failed-generic");
          setStatuses((before) => ({
            ...before,
            [itemId]: { kind: "failed", outcome, reason: sent, message },
          }));
        },
      )
      .finally(() => controllers.delete(controller));
  };

  const moveOn = (from: string, next: ItemStatus<V>) => {
    const after = (id: string) => (id === from ? next : statusOf(id));
    setChosen(nextPending(order, after, from));
    setReason("");
    setProblem(null);
    followFocus.current = true;
  };

  const choose = (outcome: Os[number]) => {
    if (current === null) return;
    const found = reasonProblem(outcome, reason);
    if (found) {
      setProblem(found);
      reasonField.current?.focus();
      return;
    }
    const sent = reason.trim() === "" ? undefined : reason.trim();
    send(current, outcome.value as V, sent);
    moveOn(current, { kind: "deciding", outcome: outcome.value as V, reason: sent });
  };

  const skip = () => {
    if (current === null) return;
    setStatuses((before) => ({ ...before, [current]: { kind: "skipped" } }));
    moveOn(current, { kind: "skipped" });
  };

  const labelOf = (value: string) => outcomes.find((outcome) => outcome.value === value)?.label;

  if (error) {
    return error.status === 403 || error.status === 404 ? (
      <ErrorState
        kind={error.status === 403 ? "forbidden" : "not-found"}
        message={error.message}
        requestId={error.requestId}
        className={className}
      />
    ) : (
      <ErrorState
        message={error.message}
        requestId={error.requestId}
        onRetry={onReload}
        className={className}
      />
    );
  }

  if (items === undefined) {
    return (
      // The same labelled region the queue will be, busy until it arrives.
      <section aria-busy="true" aria-label={label} className={cn("grid w-full gap-4", className)}>
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-48 w-full" />
      </section>
    );
  }

  const reload = (
    <Button type="button" variant="outline" size="sm" onClick={onReload}>
      {t("reload")}
    </Button>
  );

  if (list.length === 0) {
    // Nothing waiting is the queue finished, not the queue broken.
    return (
      <EmptyState
        title={t("empty-title")}
        description={t("empty-body")}
        action={reload}
        className={className}
      />
    );
  }

  const count = tally(order, statusOf);
  const whole = Math.max(total ?? 0, order.length);
  const beyond = whole - order.length;
  const failed = order.filter((id) => statusOf(id).kind === "failed");
  const firstSkipped = order.find((id) => statusOf(id).kind === "skipped");
  const required = outcomes.filter((outcome) => outcome.reason === "required");
  const status = item ? statusOf(item.id) : null;

  const reasonError =
    problem?.key === "reason-required"
      ? t("reason-required", { outcome: problem.outcome })
      : problem?.key === "reason-too-long"
        ? t("reason-too-long", { outcome: problem.outcome, max: problem.max })
        : undefined;

  const notes = [
    count.failed > 0 ? t("count-failed", { count: count.failed }) : null,
    count.skipped > 0 ? t("count-skipped", { count: count.skipped }) : null,
    count.deciding > 0 ? t("count-deciding", { count: count.deciding }) : null,
    beyond > 0 ? t("count-beyond", { count: beyond }) : null,
  ].filter((note): note is string => note !== null);

  return (
    // `w-full` with `@container`, as `SplitView` has it: inline-size containment
    // takes away the content's width, so a shrink-to-fit parent sized it to 0.
    <section aria-label={label} className={cn("@container grid w-full min-w-0 gap-4", className)}>
      <Progress
        label={label}
        value={count.decided}
        max={whole}
        readout="ratio"
        description={notes.length > 0 ? notes.join(" · ") : undefined}
      />

      {/* Always present, so a failure that arrives after focus has moved on is
          still heard. Polite: the operator is already on the next item. */}
      <p role="status" className="sr-only">
        {failed.length > 0 ? t("failed-title", { count: failed.length }) : ""}
      </p>

      {failed.length > 0 && (
        <Alert
          variant="danger"
          title={t("failed-title", { count: failed.length })}
          message={
            <ul className="grid gap-2">
              {failed.map((id) => {
                const entry = statusOf(id);
                if (entry.kind !== "failed") return null;
                return (
                  <li key={id} className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
                    <span dir="auto" className="text-foreground min-w-0 font-medium wrap-anywhere">
                      {byId.get(id)?.title}
                    </span>
                    <span className="min-w-0">
                      {t("failed-line", {
                        outcome: labelOf(entry.outcome) ?? "",
                        message: entry.message,
                      })}
                    </span>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => send(id, entry.outcome, entry.reason)}
                    >
                      {t("retry")}
                    </Button>
                  </li>
                );
              })}
            </ul>
          }
        />
      )}

      {/* Split by the queue's own width, not the viewport's: it may sit in a side panel. */}
      <div className="grid min-w-0 gap-4 @2xl:grid-cols-3">
        <div className="border-border bg-surface rounded-surface grid min-w-0 content-start gap-4 border p-4 @2xl:col-span-2">
          {item && status ? (
            <article aria-labelledby={itemHeadingId} className="grid min-w-0 gap-4">
              <Heading
                ref={itemHeading}
                id={itemHeadingId}
                tabIndex={-1}
                dir="auto"
                className="text-theme-sm text-foreground font-semibold wrap-anywhere outline-none"
              >
                {item.title}
              </Heading>
              {status.kind === "failed" && (
                <Alert
                  variant="danger"
                  title={t("this-failed", { outcome: labelOf(status.outcome) ?? "" })}
                  message={status.message}
                />
              )}
              <HeadingLevelProvider level="nested">
                <div className="min-w-0">{renderItem(item)}</div>
              </HeadingLevelProvider>
              <FormField
                label={t("reason")}
                description={
                  required.length > 0
                    ? t("reason-hint", {
                        outcomes: formatList(
                          required.map((outcome) => outcome.label),
                          { locale, type: "disjunction" },
                        ),
                      })
                    : undefined
                }
                error={reasonError}
              >
                <Textarea
                  ref={reasonField}
                  rows={3}
                  value={reason}
                  onChange={(event) => {
                    setReason(event.target.value);
                    setProblem(null);
                  }}
                />
              </FormField>
              <div className="flex flex-wrap items-center gap-2">
                {outcomes.map((outcome) => (
                  <Button
                    key={outcome.value}
                    type="button"
                    size="sm"
                    variant={OUTCOME_BUTTON[outcome.tone]}
                    onClick={() => choose(outcome)}
                  >
                    {outcome.label}
                  </Button>
                ))}
                <Button type="button" size="sm" variant="ghost" className="ms-auto" onClick={skip}>
                  {t("skip")}
                </Button>
              </div>
            </article>
          ) : (
            <div className="grid min-w-0 gap-4">
              <Heading
                ref={summaryHeading}
                tabIndex={-1}
                className="text-theme-sm text-foreground font-semibold outline-none"
              >
                {count.deciding > 0 ? t("sending-title") : t("done-title")}
              </Heading>
              <dl className="grid gap-2 @sm:grid-cols-2">
                {outcomes.map((outcome) => (
                  <div key={outcome.value} className="flex items-baseline justify-between gap-3">
                    <dt className="text-foreground-muted text-theme-sm">{outcome.label}</dt>
                    <dd className="text-foreground font-semibold tabular-nums">
                      <NumberValue value={count.byOutcome[outcome.value] ?? 0} />
                    </dd>
                  </div>
                ))}
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="text-foreground-muted text-theme-sm">{t("not-decided")}</dt>
                  <dd className="text-foreground font-semibold tabular-nums">
                    <NumberValue value={count.skipped} />
                  </dd>
                </div>
              </dl>
              <div className="flex flex-wrap gap-2">
                {firstSkipped !== undefined && (
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => {
                      setChosen(firstSkipped);
                      followFocus.current = true;
                    }}
                  >
                    {t("back-to-skipped", { count: count.skipped })}
                  </Button>
                )}
                {reload}
              </div>
            </div>
          )}
        </div>

        <ol aria-label={t("list-label")} className="grid min-w-0 content-start gap-1">
          {list.map((entry) => {
            const state = statusOf(entry.id);
            const selectable = isOpen(state);
            const here = entry.id === current;
            const body = (
              <>
                <StatusToneGlyph tone={toneOf(state, outcomes)} />
                <span dir="auto" className="min-w-0 flex-1 truncate">
                  {entry.title}
                </span>
                <span className="sr-only">{describe(state, labelOf, t)}</span>
              </>
            );
            return (
              <li key={entry.id} className="min-w-0">
                {selectable ? (
                  <button
                    type="button"
                    aria-current={here ? "true" : undefined}
                    onClick={() => {
                      setChosen(entry.id);
                      setReason("");
                      setProblem(null);
                    }}
                    className={cn(
                      "text-theme-sm text-foreground-muted hover:bg-surface-raised rounded-control focus-visible:outline-ring flex w-full min-w-0 items-center gap-2 px-2 py-1.5 text-start focus-visible:outline-2 focus-visible:outline-offset-2 pointer-coarse:min-h-(--tap-target)",
                      here && "bg-primary-subtle text-foreground font-medium",
                    )}
                  >
                    {body}
                  </button>
                ) : (
                  <div className="text-theme-sm text-foreground-subtle flex min-w-0 items-center gap-2 px-2 py-1.5">
                    {body}
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}

function toneOf(status: ItemStatus, outcomes: readonly DecisionOutcome[]): StatusTone {
  switch (status.kind) {
    case "pending":
      return "neutral";
    case "skipped":
      return "warning";
    case "deciding":
      return "progress";
    case "failed":
      return "danger";
    case "decided": {
      const tone = outcomes.find((outcome) => outcome.value === status.outcome)?.tone;
      return tone === "refuse" ? "danger" : tone === "accept" ? "success" : "info";
    }
  }
}

/** What a screen reader hears after an item's title, since the glyph is only a colour. */
function describe(
  status: ItemStatus,
  labelOf: (value: string) => string | undefined,
  t: (key: string, values?: Record<string, string>) => string,
): string {
  switch (status.kind) {
    case "pending":
      return t("status-pending");
    case "skipped":
      return t("status-skipped");
    case "deciding":
      return t("status-deciding", { outcome: labelOf(status.outcome) ?? "" });
    case "decided":
      return t("status-decided", { outcome: labelOf(status.outcome) ?? "" });
    case "failed":
      return t("status-failed", { outcome: labelOf(status.outcome) ?? "" });
  }
}
