/**
 * The shape of "run this on these records", normalised.
 *
 * Measured from the spec rather than assumed: **Quarkino** has `POST
 * /admin/bulk/{resource}`, taking `{ action, ids[], params?, dryRun? }` and
 * answering `{ processed, succeeded, failed, dryRun, results: [{ id, ok,
 * error? }] }`. Per-record results, by design.
 *
 * The base does not own the call — a fork may make one request or fan out into
 * twenty-five. What it owns is the **result**, because that is the part
 * a screen renders and the part `ux` is emphatic about: per-record, never one
 * aggregate verdict. A fork that has to fan out reduces its responses into
 * this shape with `collectBulkResults`, and every screen above it is identical.
 */

import { type AppError, isAppError } from "./app-error.ts";

/** What happened to one record. `ok: false` without an `error` is still a failure. */
export interface BulkRecordResult {
  id: string;
  ok: boolean;
  /** The server's message for this record. Human text; never branch on it. */
  error?: string;
}

export interface BulkResult {
  action: string;
  processed: number;
  succeeded: number;
  failed: number;
  /** True when nothing was actually changed. Must reach the screen. */
  dryRun: boolean;
  results: BulkRecordResult[];
}

/** What a caller passes when running one. */
export interface BulkRunOptions {
  dryRun?: boolean;
  /** Attributable, where the action requires it. */
  reason?: string;
  /** What the action asked for before it ran, by the server's own names. */
  params?: Readonly<Record<string, string | number>>;
}

/**
 * A value an action needs before it can run: a status to set, a label to
 * apply. Named by the server's parameter, labelled in the caller's words.
 */
export interface BulkAsk {
  /** The key it is sent under in `params`. */
  key: string;
  label: string;
  /** One line under it. */
  help?: string;
  /** `select` offers `options`; the others are typed, and a `number` is sent as one. */
  kind: "select" | "text" | "number" | "datetime";
  options?: readonly { value: string; label: string }[];
  /** The options are still being read. */
  loading?: boolean;
  /** Left out, it is required: an action does not ask for what it can go without. */
  optional?: boolean;
}

/**
 * A bulk action as the panel needs to know it.
 *
 * `action` and `label` come from `GET /admin/bulk/{resource}/actions`, which
 * returns those two fields **and nothing else** — no destructive flag, no
 * reason requirement, no statement of which actions support a dry run. The
 * rest is therefore declared by the caller, because the fork knows and the
 * endpoint does not say. The base names no action.
 *
 * `label` is server text and already localised per request. It does not go
 * through `messages/*.json`: translating it would mean keeping a second copy
 * of a list the server owns.
 */
export interface BulkAction {
  action: string;
  label: string;
  /** Confirms, names the subject and states the count before running. */
  destructive?: boolean;
  /** Captures an attributable reason as part of the confirmation. */
  requiresReason?: boolean;
  /** The endpoint accepts `dryRun` for this action, so a preview is offered. */
  supportsDryRun?: boolean;
  /** For a destructive one: what its confirmation says beside the count, and the word to type. */
  warning?: { body: string; typed?: string };
  /** What it asks for before it runs, sent as `params`. */
  asks?: readonly BulkAsk[];
}

/**
 * Counts derived from the records rather than read from the envelope.
 *
 * Quarkino sends `processed`, `succeeded` and `failed`, and they should agree
 * with `results` — but one derivation is easier to trust than two sources that
 * can disagree, which is the same call `data-layer` makes about `hasMore`. If
 * a server ever miscounts, the screen still matches what it lists.
 */
export function summariseBulk(
  action: string,
  results: BulkRecordResult[],
  dryRun = false,
): BulkResult {
  const succeeded = results.filter((result) => result.ok).length;
  return {
    action,
    processed: results.length,
    succeeded,
    failed: results.length - succeeded,
    dryRun,
    results,
  };
}

/** Failures first: they are what the operator is looking for. Order is stable within each group. */
export function failuresFirst(results: readonly BulkRecordResult[]): BulkRecordResult[] {
  return [...results.filter((result) => !result.ok), ...results.filter((result) => result.ok)];
}

/**
 * One result per id, for a fork that has to fan out.
 *
 * Each request settles into a result that carries its own id, so a rejection
 * is attributed to the record it belongs to by construction rather than by
 * matching positions back up afterwards. That attribution is the whole
 * point: twenty-five requests that report "some failed" have thrown away the
 * answer to *which*, and the operator then has to find it by hand.
 *
 * A rejection that is an `AppError` contributes its normalised message —
 * already stripped of anything outside the adapter's allowlist. Anything
 * else contributes no message rather than its own text, which is not localised
 * and on some runtimes carries the request URL.
 */
export async function collectBulkResults(
  action: string,
  ids: readonly string[],
  run: (id: string) => Promise<unknown>,
  options: { dryRun?: boolean } = {},
): Promise<BulkResult> {
  const results = await Promise.all(
    ids.map((id) =>
      Promise.resolve(run(id)).then(
        (): BulkRecordResult => ({ id, ok: true }),
        (reason: unknown): BulkRecordResult =>
          isAppError(reason)
            ? { id, ok: false, error: (reason as AppError).message }
            : { id, ok: false },
      ),
    ),
  );
  return summariseBulk(action, results, options.dryRun ?? false);
}
