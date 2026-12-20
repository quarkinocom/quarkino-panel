/**
 * What the `error` cell of the catalogue is standing on.
 *
 * The viewer had no way to say *give up now*: `maxAttempts` is a
 * `RealtimeOptions` field, `LogTail` is the only thing in the base that builds
 * a `RealtimeConnection`, and it did not forward it. So a refused token spent
 * between 2.5 and 30 seconds — a jittered window, measured in a browser at
 * 8,174ms on one load and 17,775ms on the next — wearing the *reconnecting*
 * chip before it wore the *failed* one, and the catalogue cell named `error`
 * demonstrated whichever the reader happened to arrive during.
 *
 * Both directions are here, because a test that only proves the failure
 * happens proves nothing about the limit: with the default, the same refusal
 * is still reconnecting.
 */
import assert from "node:assert/strict";
import test from "node:test";

import * as React from "react";
import { act, screen } from "@testing-library/react";

import { renderPanel } from "../support/render.tsx";
import { LogTail } from "../../src/components/ui/log-tail.tsx";

const settle = async () => {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
};

/** A token endpoint that has nothing to give, which is the cell's own case. */
const refuse = async () => {
  throw new Error("no token");
};

test("one attempt reports a dead stream on the first frame, not on a backoff", async () => {
  renderPanel(<LogTail resolve={refuse} label="stream" maxAttempts={1} />);
  await settle();

  // No clock is advanced anywhere in this test: if the reading needed a timer
  // to arrive, it would not be here.
  assert.ok(screen.getByText("Could not connect"), "still retrying after one refusal");
  assert.equal(screen.queryByText("Reconnecting"), null);
});

test("the default still retries, so the limit is honoured rather than always failing", async () => {
  renderPanel(<LogTail resolve={refuse} label="stream" />);
  await settle();

  assert.ok(screen.getByText("Reconnecting"), "gave up on the first refusal");
  assert.equal(screen.queryByText("Could not connect"), null);
});
