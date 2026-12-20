import assert from "node:assert/strict";
import test from "node:test";

/**
 * `VerdictAction`: a verdict that stays, and a check that never got an
 * answer told apart from one that failed.
 */
import * as React from "react";
import { act } from "@testing-library/react";

import { renderPanel } from "../support/render.tsx";
import { VerdictAction, type Verdict } from "../../src/components/ui/verdict-action.tsx";

function checker() {
  const pending: ((outcome: { verdict?: Verdict; error?: unknown }) => void)[] = [];
  const run = () =>
    new Promise<Verdict>((resolve, reject) =>
      pending.push(({ verdict, error }) => (verdict ? resolve(verdict) : reject(error))),
    );
  const answer = (outcome: { verdict?: Verdict; error?: unknown }) =>
    act(async () => void pending.splice(0).forEach((go) => go(outcome)));
  return { run, answer };
}

test("nothing is said until it is asked, and the verdict stays with its reason", async () => {
  const check = checker();
  const view = renderPanel(<VerdictAction label="Test the connection" run={check.run} />);
  const status = view.getByRole("status");
  assert.equal(status.textContent, "");

  act(() => view.getByRole("button", { name: "Test the connection" }).click());
  await check.answer({ verdict: { ok: false, reason: "535 authentication failed." } });
  assert.match(status.textContent ?? "", /^Failed535 authentication failed\./);

  // Checking again keeps the last answer on screen until the new one lands.
  act(() => view.getByRole("button", { name: "Test the connection" }).click());
  assert.match(status.textContent ?? "", /535 authentication failed\./);
  await check.answer({ verdict: { ok: true, detail: "Connected in 142 ms." } });
  assert.match(status.textContent ?? "", /^PassedConnected in 142 ms\./);
  assert.doesNotMatch(status.textContent ?? "", /535/);
});

test("a check that got no answer says so, and is not drawn as a failed verdict", async () => {
  const check = checker();
  const view = renderPanel(<VerdictAction label="Send a test" run={check.run} />);
  act(() => view.getByRole("button", { name: "Send a test" }).click());
  await check.answer({
    error: { code: "NETWORK_ERROR", message: "The server did not answer.", status: 0 },
  });
  const text = view.getByRole("status").textContent ?? "";
  assert.match(text, /^No answerThe server did not answer\./);
  assert.doesNotMatch(text, /Failed/);
});

test("leaving cancels a check still running", () => {
  let signal: AbortSignal | null = null;
  const view = renderPanel(
    <VerdictAction
      label="Test"
      run={(given) => {
        signal = given;
        return new Promise(() => {});
      }}
    />,
  );
  act(() => view.getByRole("button", { name: "Test" }).click());
  view.unmount();
  assert.equal((signal as AbortSignal | null)?.aborted, true);
});
