/**
 * What `DecisionQueue` decides with, and the arithmetic of moving through one
 * — the half a test can hold without a DOM.
 *
 * Read from both specs before anything here was written. Queues share this
 * shape, among them Quarkino's moderation of posts and of profiles. They disagree on the two things a
 * `kind` prop would have had to guess:
 *
 * - **how many outcomes there are** — Quarkino moderates into three, approved,
 *   rejected and spam — so outcomes are a declared list, not two props;
 * - **whether a reason is required** — no spec requires one anywhere, and a
 *   refusal without one is still a refusal the author never understands. So the
 *   fork declares it per outcome, and the declaration reaches the type.
 */

export type DecisionTone = "accept" | "refuse" | "neutral";

export interface DecisionOutcome<V extends string = string> {
  /** What the resolver receives. The backend's own value, never shown. */
  value: V;
  /** What the button says, in the fork's words and already translated. */
  label: string;
  /** How the button is drawn. A refusal is drawn as one; nothing is inferred from `value`. */
  tone: DecisionTone;
  /** Whether this outcome may be sent without a reason. */
  reason: "required" | "optional";
  /** The backend's cap on the reason, where it has one: 500 on Quarkino's moderation. */
  maxLength?: number;
}

/**
 * Declares a queue's outcomes, keeping each one's literal `value` and `reason`
 * so `Decision` can tell a required reason from an optional one.
 */
export function defineOutcomes<const T extends readonly DecisionOutcome[]>(outcomes: T): T {
  return outcomes;
}

type DecisionFor<O> = O extends { value: infer V; reason: "required" }
  ? { outcome: V; reason: string }
  : O extends { value: infer V }
    ? { outcome: V; reason?: string }
    : never;

/**
 * One decision, as the resolver receives it. **The asymmetry is in the type**:
 * an outcome declared `reason: "required"` carries `reason: string`, and the
 * others carry it optionally — `ErrorState`'s bargain, where retry is a type
 * error on a 403.
 */
export type Decision<Os extends readonly DecisionOutcome[]> = { itemId: string } & DecisionFor<
  Os[number]
>;

export type OutcomeValue<Os extends readonly DecisionOutcome[]> = Os[number]["value"];

/** Where one item has got to in this sitting. */
export type ItemStatus<V extends string = string> =
  | { kind: "pending" }
  /** Passed over. Not a decision — recertification calls what is left *unattested*. */
  | { kind: "skipped" }
  | { kind: "deciding"; outcome: V; reason?: string }
  | { kind: "decided"; outcome: V }
  /** Sent and refused. The same outcome and reason can be sent again. */
  | { kind: "failed"; outcome: V; reason?: string; message: string };

/** An item the operator can still act on here. */
export function isOpen(status: ItemStatus): boolean {
  return status.kind === "pending" || status.kind === "skipped" || status.kind === "failed";
}

/**
 * The next item waiting for a first look, after `after` and wrapping to the
 * start. Only *pending* ones: a skipped item was passed over on purpose and a
 * failed one is listed with its retry, and walking the operator back into
 * either would undo a choice they just made.
 */
export function nextPending(
  order: readonly string[],
  statusOf: (id: string) => ItemStatus,
  after: string | null,
): string | null {
  const start = after === null ? 0 : order.indexOf(after) + 1;
  for (let step = 0; step < order.length; step++) {
    const id = order[(start + step) % order.length]!;
    if (id !== after && statusOf(id).kind === "pending") return id;
  }
  return null;
}

export interface QueueTally {
  /** Decided per outcome, including what arrived already decided. */
  byOutcome: Record<string, number>;
  decided: number;
  deciding: number;
  failed: number;
  skipped: number;
  pending: number;
}

export function tally<V extends string>(
  order: readonly string[],
  statusOf: (id: string) => ItemStatus<V>,
): QueueTally {
  const result: QueueTally = {
    byOutcome: {},
    decided: 0,
    deciding: 0,
    failed: 0,
    skipped: 0,
    pending: 0,
  };
  for (const id of order) {
    const status = statusOf(id);
    if (status.kind === "decided") {
      result.decided += 1;
      result.byOutcome[status.outcome] = (result.byOutcome[status.outcome] ?? 0) + 1;
    } else if (status.kind === "deciding") result.deciding += 1;
    else if (status.kind === "failed") result.failed += 1;
    else if (status.kind === "skipped") result.skipped += 1;
    else result.pending += 1;
  }
  return result;
}

export type ReasonProblem =
  | { key: "reason-required"; outcome: string }
  | { key: "reason-too-long"; outcome: string; max: number };

/** Whether `reason` may go with `outcome`, measured on what would be sent. */
export function reasonProblem(outcome: DecisionOutcome, reason: string): ReasonProblem | null {
  const sent = reason.trim();
  if (outcome.reason === "required" && sent === "") {
    return { key: "reason-required", outcome: outcome.label };
  }
  if (outcome.maxLength !== undefined && sent.length > outcome.maxLength) {
    return { key: "reason-too-long", outcome: outcome.label, max: outcome.maxLength };
  }
  return null;
}
