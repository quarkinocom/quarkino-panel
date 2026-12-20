import assert from "node:assert/strict";
import test from "node:test";

/**
 * The arithmetic of a decision queue, and the type that makes a
 * refusal without a reason fail to compile.
 */
import {
  type Decision,
  defineOutcomes,
  type ItemStatus,
  nextPending,
  reasonProblem,
  tally,
} from "../../src/components/ui/decision-queue-model.ts";

const outcomes = defineOutcomes([
  { value: "approve", label: "Approve", tone: "accept", reason: "optional" },
  { value: "reject", label: "Reject", tone: "refuse", reason: "required", maxLength: 10 },
] as const);

/* ---- The asymmetry is in the type (criterion 3) -------------------------- */

type D = Decision<typeof outcomes>;
const approved: D = { itemId: "a", outcome: "approve" };
const rejected: D = { itemId: "a", outcome: "reject", reason: "duplicate" };
// @ts-expect-error: a refusal declared `reason: "required"` cannot be sent without one.
const unexplained: D = { itemId: "a", outcome: "reject" };
// @ts-expect-error: only a declared outcome can be sent.
const invented: D = { itemId: "a", outcome: "maybe" };

test("the declared outcomes shape the decision type (checked by typecheck, not at runtime)", () => {
  // A required reason is a string the resolver can use without a guard.
  const reasonOf = (decision: D) => (decision.outcome === "reject" ? decision.reason.length : 0);
  assert.equal(reasonOf(rejected), 9);
  assert.equal(reasonOf(approved), 0);
  assert.ok(unexplained && invented);
});

/* ---- Moving through ----------------------------------------------------- */

function statuses(entries: Record<string, ItemStatus>) {
  return (id: string): ItemStatus => entries[id] ?? { kind: "pending" };
}

test("the next item is the next pending one, wrapping, and never a skipped or failed one", () => {
  const order = ["a", "b", "c", "d"];
  const of = statuses({
    b: { kind: "skipped" },
    c: { kind: "failed", outcome: "reject", message: "no" },
  });
  assert.equal(nextPending(order, of, null), "a");
  assert.equal(nextPending(order, of, "a"), "d");
  assert.equal(nextPending(order, of, "d"), "a", "it wraps to the start");
  const allDone = statuses({
    a: { kind: "decided", outcome: "approve" },
    b: { kind: "skipped" },
    c: { kind: "deciding", outcome: "approve" },
    d: { kind: "decided", outcome: "reject" },
  });
  assert.equal(nextPending(order, allDone, "a"), null);
  assert.equal(nextPending([], allDone, null), null);
});

test("the tally counts each outcome, and a skip is counted apart from every one of them", () => {
  const count = tally(
    ["a", "b", "c", "d", "e", "f"],
    statuses({
      a: { kind: "decided", outcome: "approve" },
      b: { kind: "decided", outcome: "approve" },
      c: { kind: "decided", outcome: "reject" },
      d: { kind: "skipped" },
      e: { kind: "failed", outcome: "reject", message: "no" },
    }),
  );
  assert.deepEqual(count, {
    byOutcome: { approve: 2, reject: 1 },
    decided: 3,
    deciding: 0,
    failed: 1,
    skipped: 1,
    pending: 1,
  });
});

test("a reason is measured as it would be sent: trimmed, then held to the outcome's rule and cap", () => {
  const [approve, reject] = outcomes;
  assert.equal(reasonProblem(approve, ""), null);
  assert.deepEqual(reasonProblem(reject, "   "), { key: "reason-required", outcome: "Reject" });
  assert.equal(reasonProblem(reject, "  duplicate  "), null, "the spaces around it are not sent");
  assert.deepEqual(reasonProblem(reject, "far too long a reason"), {
    key: "reason-too-long",
    outcome: "Reject",
    max: 10,
  });
});
