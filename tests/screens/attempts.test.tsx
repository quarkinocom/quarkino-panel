/** What a write carries beside its body: the version it was made from, and the name of the attempt. */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { act } from "@testing-library/react";

import type { Operation } from "../../src/lib/api/operations.ts";
import type { RawResponse } from "../../src/lib/api/transport.ts";
import { StepUpGateProvider, type StepUpGate } from "../../src/lib/api/react/step-up.ts";
import { PageProvider, usePage } from "../../src/lib/pages/PageProvider.tsx";
import type { PageConfig } from "../../src/lib/pages/schema.ts";
import { refusal, renderScreen } from "../support/screen.tsx";

const config = { id: "test", views: {}, dialogs: {} } as unknown as PageConfig;
const send: Operation = { id: "send", method: "POST", path: "/x/{id}/send", idempotent: true };
const change: Operation = { id: "change", method: "PATCH", path: "/x/{id}" };

function mount(answers: (() => RawResponse)[]) {
  const held: { page?: ReturnType<typeof usePage> } = {};
  function Take() {
    held.page = usePage();
    return null;
  }
  const { sent } = renderScreen(
    <PageProvider config={config} binding={{ views: {} } as never} t={String} params={{ id: "1" }}>
      <Take />
    </PageProvider>,
    { answer: () => answers.shift()!() },
  );
  const perform = (...given: Parameters<NonNullable<typeof held.page>["perform"]>) =>
    act(() => held.page!.perform(...given).catch(() => undefined));
  return { sent, perform, page: () => held.page! };
}

const lost = (): RawResponse => {
  throw new TypeError("fetch failed");
};
const done = (): RawResponse => ({ ok: true, status: 200, body: {} });

test("a send nobody heard the end of is asked for again under the same name", async () => {
  const { sent, perform } = mount([lost, done, done, () => refusal(409, "CONFLICT"), done]);
  for (let at = 0; at < 5; at += 1) await perform(send, { body: { to: "all" } });
  const keys = sent.map(({ idempotencyKey }) => idempotencyKey!);
  assert.ok(keys.every((key) => key.length >= 16));
  assert.equal(keys[0], keys[1], "after no answer");
  assert.notEqual(keys[1], keys[2], "after it was done");
  assert.notEqual(keys[3], keys[4], "after a refusal");
});

const running = (): RawResponse => ({
  ok: false,
  status: 409,
  body: {
    error: { code: "CONFLICT", key: "idempotency.in_progress", message: "Still running." },
  },
});

test("an attempt still running, unread or turned away keeps its key; a refusal does not", async () => {
  const { sent, perform } = mount([
    running,
    () => refusal(429, "RATE_LIMITED"),
    () => refusal(408, "TIMEOUT"),
    () => refusal(503, "UNAVAILABLE"),
    () => refusal(422, "VALIDATION_FAILED"),
    done,
  ]);
  for (let at = 0; at < 6; at += 1) await perform(send, { body: { to: "all" } });
  const keys = sent.map(({ idempotencyKey }) => idempotencyKey!);
  assert.deepEqual(keys.slice(0, 5), Array(5).fill(keys[0]), "the same attempt until it is read");
  assert.notEqual(keys[5], keys[4], "a refusal on the merits ends it");
});

test("another input is another attempt, and each keeps its own key", async () => {
  const { sent, perform } = mount([lost, lost, lost]);
  await perform(send, { body: { to: "all" } });
  await perform(send, { body: { to: "some" } });
  await perform(send, { body: { to: "all" } });
  const [all, some, again] = sent.map(({ idempotencyKey }) => idempotencyKey);
  assert.notEqual(some, all);
  assert.equal(again, all);
});

test("an attempt nobody heard the end of outlives the page that sent it", async () => {
  const held: { page?: ReturnType<typeof usePage>; show?: (shown: boolean) => void } = {};
  function Take() {
    held.page = usePage();
    return null;
  }
  function Toggle() {
    const [shown, setShown] = React.useState(true);
    held.show = setShown;
    return shown ? (
      <PageProvider
        config={config}
        binding={{ views: {} } as never}
        t={String}
        params={{ id: "1" }}
      >
        <Take />
      </PageProvider>
    ) : null;
  }
  const answers = [lost, done];
  const { sent } = renderScreen(<Toggle />, { answer: () => answers.shift()!() });
  await act(() => held.page!.perform(send, { body: { to: "all" } }).catch(() => undefined));
  await act(async () => held.show!(false));
  await act(async () => held.show!(true));
  await act(() => held.page!.perform(send, { body: { to: "all" } }).catch(() => undefined));
  assert.equal(sent.length, 2);
  assert.equal(sent[1]!.idempotencyKey, sent[0]!.idempotencyKey);
});

test("a step-up asked for on the way is the same attempt, cancelled or granted", async () => {
  const stepUp = (): RawResponse => refusal(403, "STEP_UP_REQUIRED", "Prove it again.");
  const grants = [false, true];
  const gate: StepUpGate = {
    adapter: {
      factor: "password",
      required: (error) => (error as { code?: string }).code === "STEP_UP_REQUIRED",
      exchange: async () => ({ granted: true }),
    },
    ask: async () => grants.shift()!,
  };
  const held: { page?: ReturnType<typeof usePage> } = {};
  function Take() {
    held.page = usePage();
    return null;
  }
  const answers = [stepUp, stepUp, done];
  const { sent } = renderScreen(
    <StepUpGateProvider value={gate}>
      <PageProvider
        config={config}
        binding={{ views: {} } as never}
        t={String}
        params={{ id: "1" }}
      >
        <Take />
      </PageProvider>
    </StepUpGateProvider>,
    { answer: () => answers.shift()!() },
  );
  // Cancelled: the refusal comes back, and the key is kept for the next press.
  await act(() => held.page!.perform(send, { body: { to: "all" } }).catch(() => undefined));
  // Granted: sent again from inside, as it was.
  await act(() => held.page!.perform(send, { body: { to: "all" } }).catch(() => undefined));
  assert.equal(sent.length, 3);
  assert.deepEqual(
    sent.map(({ idempotencyKey }) => idempotencyKey),
    Array(3).fill(sent[0]!.idempotencyKey),
  );
});

test("an attempt the caller names keeps that name, however often it is sent", async () => {
  const { sent, perform } = mount([lost, done]);
  await perform(send, { body: { to: "all" }, idempotencyKey: "own-key-0123456789" });
  await perform(send, { body: { to: "all" }, idempotencyKey: "own-key-0123456789" });
  assert.deepEqual(
    sent.map(({ idempotencyKey }) => idempotencyKey),
    ["own-key-0123456789", "own-key-0123456789"],
  );
});

test("a write says the version it was made from, and names no attempt nobody asked for", async () => {
  const { sent, perform } = mount([done]);
  await perform(change, { body: {}, ifMatch: "7" });
  assert.deepEqual([sent[0]?.ifMatch, sent[0]?.idempotencyKey], ["7", undefined]);
});

test("an amount is read in the currency it came with, and never divided by a guess", () => {
  const { page } = mount([]);
  const { money } = page().reading;
  assert.match(money(1250, "EUR"), /12\.50/);
  assert.match(money(50000, "IRT"), /50,000.*Toman/);
  assert.match(money(50000, "POINTS"), /50,000 POINTS, in its smallest unit/);
});
