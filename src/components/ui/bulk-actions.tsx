"use client";

import { useTranslations } from "next-intl";
import * as React from "react";

import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { Modal, ModalBody, ModalFooter, ModalHeader } from "@/components/ui/modal";
import { NativeSelect } from "@/components/ui/native-select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { StatusChip } from "@/components/ui/status-chip";
import {
  failuresFirst,
  type BulkAction,
  type BulkAsk,
  type BulkResult,
  type BulkRunOptions,
} from "@/lib/api/bulk";
import { cn } from "@/lib/cn";

export interface BulkActionBarProps extends Omit<
  React.ComponentPropsWithoutRef<"div">,
  "children"
> {
  /** How many records are selected, across every page they came from. */
  count: number;
  /**
   * How many of them are on the page in front of the operator.
   *
   * When it is fewer than `count`, the bar says so. `ux`'s worst bulk failure
   * is an operator who believes they are acting on what they can see: the
   * selection legitimately spans pages — `POST /admin/bulk/{resource}` takes
   * an explicit id array, so it is as sendable as any other — but that has to
   * be *said*, not inferred from a number they cannot check.
   */
  countOnPage?: number;
  /**
   * From `GET /admin/bulk/{resource}/actions`, capability-filtered by the
   * server. **Empty is a state, not nothing**: an operator who selects rows
   * and sees no buttons cannot tell a permission boundary from a broken page.
   */
  actions: readonly BulkAction[];
  /**
   * What is being acted on, in the caller's words — "12 records", "۱۲ سفارش".
   * A function of the count so the language can pluralise. The base names no
   * subject; this is the one string here it cannot supply.
   */
  subject: (count: number) => string;
  onRun: (action: BulkAction, options: BulkRunOptions) => Promise<BulkResult>;
  onClear: () => void;
}

/**
 * What to do with a selection, and what came of it.
 *
 * The bar and the results are one component on purpose. `ux` and
 * `operator-experience` both make the same demand — per-record results, never
 * one aggregate verdict — and the reason is practical: "3 of 10 failed" sends
 * an operator hunting for which three. Putting the answer somewhere other than
 * where they pressed the button sends them hunting too.
 *
 * Nothing here knows what a record is or what an action does. The labels are
 * the server's, already localised per request; which actions are destructive,
 * need a reason or support a preview is declared by the caller, because
 * `GET .../actions` returns `action` and `label` and nothing else.
 */
export function BulkActionBar({
  count,
  countOnPage,
  actions,
  subject,
  onRun,
  onClear,
  className,
  ...props
}: BulkActionBarProps) {
  const t = useTranslations("bulk");
  const [pending, setPending] = React.useState<string | null>(null);
  const [result, setResult] = React.useState<BulkResult | null>(null);
  const [confirming, setConfirming] = React.useState<BulkAction | null>(null);
  const [asking, setAsking] = React.useState<BulkAction | null>(null);

  // Nothing selected, nothing to say. The bar appearing *is* the feedback that
  // a selection exists, so an empty one that lingers is noise.
  if (count === 0) return null;

  const run = async (action: BulkAction, options: BulkRunOptions) => {
    setPending(action.action);
    try {
      setResult(await onRun(action, options));
    } finally {
      setPending(null);
    }
  };

  const start = (action: BulkAction) => {
    if (action.asks?.length) setAsking(action);
    else if (action.destructive || action.requiresReason) setConfirming(action);
    else void run(action, {});
  };

  const beyondPage = countOnPage === undefined ? 0 : count - countOnPage;

  return (
    <div {...props} className={cn("flex flex-col gap-3", className)}>
      <div className="border-border-strong bg-surface-raised rounded-panel flex flex-wrap items-center gap-3 border p-3">
        <div className="flex min-w-0 flex-col">
          {/* The count is announced, not only drawn: an operator selecting with
              the keyboard never sees this line change. */}
          <p aria-live="polite" className="text-theme-sm text-foreground font-medium">
            {subject(count)}
          </p>
          {beyondPage > 0 && (
            <p className="text-theme-xs text-foreground-subtle">
              {t("beyond-page", { count: beyondPage })}
            </p>
          )}
        </div>

        <div className="ms-auto flex flex-wrap items-center gap-2">
          {actions.length === 0 ? (
            <p className="text-theme-xs text-foreground-subtle">{t("no-actions")}</p>
          ) : (
            actions.map((action) => (
              <div key={action.action} className="flex items-center gap-1">
                <Button
                  size="sm"
                  variant={action.destructive ? "danger" : "outline"}
                  loading={pending === action.action}
                  onClick={() => start(action)}
                >
                  {action.label}
                </Button>
                {action.supportsDryRun && (
                  <Button
                    size="sm"
                    variant="ghost"
                    loading={pending === `${action.action}:dry`}
                    onClick={() => void run(action, { dryRun: true })}
                    // The action's own name is on the button beside it, so the
                    // preview says which one it previews rather than "preview".
                    aria-label={t("preview-of", { action: action.label })}
                  >
                    {t("preview")}
                  </Button>
                )}
              </div>
            ))
          )}
          <Button size="sm" variant="ghost" onClick={onClear}>
            {t("clear")}
          </Button>
        </div>
      </div>

      {result && <BulkResults result={result} onDismiss={() => setResult(null)} />}

      {asking && (
        <AskDialog
          action={asking}
          subject={subject(count)}
          pending={pending === asking.action}
          onClose={() => setAsking(null)}
          onRun={(params) => {
            const action = asking;
            setAsking(null);
            void run(action, { params });
          }}
        />
      )}

      {confirming && (
        <ConfirmDialog
          open
          onOpenChange={(open) => {
            if (!open) setConfirming(null);
          }}
          // The verb the button used, so the flow reads with one word for one
          // act — `ux` is explicit that three words for one act is how a panel
          // becomes untrustworthy.
          title={confirming.label}
          description={subject(count)}
          confirmLabel={confirming.label}
          cancelLabel={t("cancel")}
          tone={confirming.destructive ? "danger" : "default"}
          reason={
            confirming.requiresReason
              ? { label: t("reason"), placeholder: t("reason-placeholder"), required: true }
              : undefined
          }
          pending={pending === confirming.action}
          onConfirm={(reason) => {
            const action = confirming;
            setConfirming(null);
            void run(action, { reason });
          }}
        />
      )}
    </div>
  );
}

/**
 * What an action asks for before it runs, asked once for the whole selection.
 * The button runs it with the same word it was started with, and is held back
 * until every value it needs is there.
 */
function AskDialog({
  action,
  subject,
  pending,
  onClose,
  onRun,
}: {
  action: BulkAction;
  subject: string;
  pending: boolean;
  onClose: () => void;
  onRun: (params: Readonly<Record<string, string>>) => void;
}) {
  const t = useTranslations("bulk");
  const asks: readonly BulkAsk[] = action.asks ?? [];
  const [values, setValues] = React.useState<Record<string, string>>({});
  const missing = asks.some((ask) => !ask.optional && !values[ask.key]?.trim());
  const set = (key: string, value: string) => setValues((now) => ({ ...now, [key]: value }));

  return (
    <Modal isOpen onClose={onClose} layout="sections">
      <ModalHeader title={action.label} description={subject} />
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (missing) return;
          const params = Object.fromEntries(
            asks.flatMap((ask) => {
              const value = values[ask.key]?.trim();
              return value ? [[ask.key, value]] : [];
            }),
          );
          onRun(params);
        }}
      >
        <ModalBody className="flex flex-col gap-4">
          {asks.map((ask) => (
            <FormField key={ask.key} label={ask.label} required={!ask.optional}>
              {ask.kind === "select" ? (
                <NativeSelect
                  value={values[ask.key] ?? ""}
                  disabled={ask.loading}
                  onChange={(event) => set(ask.key, event.target.value)}
                >
                  <option value="">{ask.loading ? t("loading") : t("choose")}</option>
                  {(ask.options ?? []).map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </NativeSelect>
              ) : (
                <Input
                  value={values[ask.key] ?? ""}
                  onChange={(event) => set(ask.key, event.target.value)}
                />
              )}
            </FormField>
          ))}
        </ModalBody>
        <ModalFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            {t("cancel")}
          </Button>
          <Button type="submit" disabled={missing} loading={pending}>
            {action.label}
          </Button>
        </ModalFooter>
      </form>
    </Modal>
  );
}

export interface BulkResultsProps extends Omit<React.ComponentPropsWithoutRef<"div">, "children"> {
  result: BulkResult;
  onDismiss: () => void;
}

/**
 * Which records succeeded and which did not, one line each.
 *
 * The summary is there because a count is genuinely useful; the list is there
 * because the count is not the answer. Failures come first — they are what the
 * operator opened this for, and making them scroll past forty successes to
 * find three failures is the aggregate problem in a different shape.
 *
 * A dry run says so at the top and again in the tone of the chip. An operator
 * who thinks a preview was the real thing will run it twice.
 */
export function BulkResults({ result, onDismiss, className, ...props }: BulkResultsProps) {
  const t = useTranslations("bulk");
  const ordered = React.useMemo(() => failuresFirst(result.results), [result.results]);

  return (
    <div
      {...props}
      className={cn(
        "border-border bg-surface rounded-panel flex flex-col gap-3 border p-4",
        className,
      )}
    >
      <div className="flex flex-wrap items-center gap-3">
        <p aria-live="polite" className="text-theme-sm text-foreground font-medium">
          {t("succeeded", { count: result.succeeded })} · {t("failed", { count: result.failed })}
        </p>
        {result.dryRun && <StatusChip tone="info">{t("dry-run-badge")}</StatusChip>}
        <Button size="sm" variant="ghost" className="ms-auto" onClick={onDismiss}>
          {t("dismiss")}
        </Button>
      </div>

      {result.dryRun && <p className="text-theme-xs text-foreground-muted">{t("dry-run-note")}</p>}

      <ScrollArea className="max-h-64" label={t("results")}>
        <ul className="flex flex-col gap-1.5">
          {ordered.map((record) => (
            <li key={record.id} className="flex flex-wrap items-baseline gap-2">
              <StatusChip tone={record.ok ? "success" : "danger"}>
                {record.ok ? t("ok") : t("not-ok")}
              </StatusChip>
              {/* An id is a Latin identifier however Persian the panel is, and
                  it is the thing that gets pasted into a support thread. */}
              <span dir="ltr" className="text-theme-xs text-foreground font-mono">
                {record.id}
              </span>
              {!record.ok && (
                <span className="text-theme-xs text-foreground-muted">
                  {/* The server's message when there is one. A failure with no
                      message still has to look like a failure. */}
                  {record.error ?? t("no-reason")}
                </span>
              )}
            </li>
          ))}
        </ul>
      </ScrollArea>
    </div>
  );
}
