import assert from "node:assert/strict";
import test from "node:test";

/**
 * The step-up loop, without a dialog: what runs, how often, and which
 * error an operator ends up holding when the answer is no.
 */
import {
  runWithStepUp,
  type StepUpGate,
  type StepUpReason,
} from "../../src/lib/api/react/step-up.ts";

const STEP_UP = { code: "FORBIDDEN", message: "Step up first", status: 403 };
const OTHER = { code: "CONFLICT", message: "Taken", status: 409 };

function gate(answers: boolean[]) {
  const asked: StepUpReason[] = [];
  const value: StepUpGate = {
    adapter: {
      factor: "code",
      required: (error) => error === STEP_UP,
      exchange: async () => ({ granted: true }),
    },
    ask: async (reason) => {
      asked.push(reason);
      return answers.shift() ?? false;
    },
  };
  return { value, asked };
}

/** An action that fails with `failures` in turn and then succeeds. */
function action(failures: unknown[]) {
  let runs = 0;
  return {
    run: async () => {
      runs += 1;
      const failure = failures.shift();
      if (failure !== undefined) throw failure;
      return "done";
    },
    runs: () => runs,
  };
}

test("with no gate the action simply runs, and its refusal is its own", async () => {
  const { run, runs } = action([STEP_UP]);
  await assert.rejects(runWithStepUp(run, null), (error) => error === STEP_UP);
  assert.equal(runs(), 1);
});

test("a grant runs the same action again, once", async () => {
  const { value, asked } = gate([true]);
  const { run, runs } = action([STEP_UP]);
  assert.equal(await runWithStepUp(run, value), "done");
  assert.deepEqual(asked, ["required"]);
  assert.equal(runs(), 2);
});

test("an error the adapter does not recognise is not a reason to ask", async () => {
  const { value, asked } = gate([true]);
  const { run, runs } = action([OTHER]);
  await assert.rejects(runWithStepUp(run, value), (error) => error === OTHER);
  assert.deepEqual(asked, []);
  assert.equal(runs(), 1);
});

test("cancelling fails the action with the error that asked, and runs nothing more", async () => {
  const { value, asked } = gate([false]);
  const { run, runs } = action([STEP_UP]);
  await assert.rejects(runWithStepUp(run, value), (error) => error === STEP_UP);
  assert.deepEqual(asked, ["required"]);
  assert.equal(runs(), 1);
});

test("a grant that lapses is asked for once more, saying so, and a second lapse is not a loop", async () => {
  const { value, asked } = gate([true, true, true]);
  const { run, runs } = action([STEP_UP, STEP_UP, STEP_UP, STEP_UP]);
  await assert.rejects(runWithStepUp(run, value), (error) => error === STEP_UP);
  assert.deepEqual(asked, ["required", "expired"]);
  assert.equal(runs(), 3);

  // And a lapse followed by a grant that holds is a success.
  const second = gate([true, true]);
  const recovering = action([STEP_UP, STEP_UP]);
  assert.equal(await runWithStepUp(recovering.run, second.value), "done");
  assert.deepEqual(second.asked, ["required", "expired"]);
});
