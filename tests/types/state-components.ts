/**
 * The constraints that are types rather than assertions.
 *
 * An earlier issue says an empty state without a next step must not be *constructible*, and
 * that a retry on a 403 must not be *offerable*. Neither of those is something
 * a runtime test can prove — by the time a test can call the component, the
 * code that would have been wrong has already been written.
 *
 * `@ts-expect-error` inverts that. Each line below must fail to compile; if one
 * ever starts compiling, TypeScript reports the directive as unused and
 * `npm run typecheck` fails. So the gate is not "we remembered to check" — it
 * is "the constraint stopped existing", which is exactly the event worth
 * failing on.
 *
 * Not named `*.test.ts`, so `node --test` does not try to run it. Its whole
 * job is to be typechecked by `tsc -p tests/tsconfig.json`.
 *
 * The positive controls are not padding. A file of expected errors passes
 * happily when the import is broken and *everything* errors, which is the
 * shape of a test that passes for the wrong reason.
 */
import type { EmptyStateProps } from "@/components/ui/empty-state";
import type { ErrorStateProps } from "@/components/ui/error-state";
import type { StatusChipProps } from "@/components/ui/status-chip";
import type { StatusStepsProps } from "@/components/ui/status-steps";

/* ---- EmptyState: the next action is required -------------------------- */

// @ts-expect-error `action` is required: an empty state with no way forward.
export const emptyWithoutAction: EmptyStateProps = { title: "t" };

// @ts-expect-error the zero variant must carry the value it is reporting.
export const zeroWithoutValue: EmptyStateProps = { variant: "zero", title: "t", action: null };

// @ts-expect-error a value without the zero variant is the wrong state.
export const valueWithoutZero: EmptyStateProps = { title: "t", action: null, value: 0 };

export const emptyOk: EmptyStateProps = { title: "t", action: null };
export const zeroOk: EmptyStateProps = { variant: "zero", value: 0, title: "t", action: null };

/* ---- ErrorState: only a generic error can be retried ------------------ */

// @ts-expect-error retrying a 403 asks the same question and gets the same answer.
export const retryForbidden: ErrorStateProps = { kind: "forbidden", onRetry: () => {} };

// @ts-expect-error retrying a 404 fetches the same absence.
export const retryNotFound: ErrorStateProps = { kind: "not-found", onRetry: () => {} };

export const retryError: ErrorStateProps = { kind: "error", onRetry: () => {} };
export const forbiddenOk: ErrorStateProps = { kind: "forbidden" };

/* ---- StatusChip: a tone is never inferred ----------------------------- */

// @ts-expect-error a chip whose tone was forgotten renders "Failed" in grey.
export const chipWithoutTone: StatusChipProps = { children: "x" };

// @ts-expect-error tones are the six semantic ones, never a colour or a domain.
export const chipDomainTone: StatusChipProps = { tone: "published", children: "x" };

export const chipOk: StatusChipProps = { tone: "danger", children: "x" };

/* ---- StatusSteps: a sequence has to be named -------------------------- */

// @ts-expect-error an unlabelled list of five words is not a sequence.
export const stepsWithoutLabel: StatusStepsProps = { steps: [], current: "a" };

export const stepsOk: StatusStepsProps = { steps: [], current: "a", label: "l" };
