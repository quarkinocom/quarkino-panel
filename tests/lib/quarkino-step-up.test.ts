/**
 * Quarkino's step-up, against an auth route that answers as the panel's does.
 */
import assert from "node:assert/strict";
import test from "node:test";

import { quarkinoAdapter } from "../../src/lib/api/adapters/quarkino.ts";
import { quarkinoStepUp } from "../../src/lib/api/adapters/quarkino-step-up.ts";
import type { AppError } from "../../src/lib/api/app-error.ts";
import type { Session } from "../../src/lib/api/session/capabilities.ts";
import { panelRouteAdapter } from "../../src/lib/api/session/route-adapter.ts";
import { ApiClient } from "../../src/lib/api/transport.ts";

const signal = new AbortController().signal;

function stepUpAgainst(error: AppError | null, session: Session | null = null) {
  const auth = new ApiClient({
    baseUrl: "/api/auth",
    adapter: panelRouteAdapter(quarkinoAdapter),
    transport: async () =>
      error
        ? { ok: false, status: error.status, body: { error } }
        : { ok: true, status: 200, body: { ok: true } },
    fallbackMessage: "No answer.",
  });
  return quarkinoStepUp({ session, auth });
}

test("only the backend's own demand is one", () => {
  const { required } = stepUpAgainst(null);
  assert.equal(required({ code: "STEP_UP_REQUIRED", message: "", status: 403 }), true);
  assert.equal(required({ code: "FORBIDDEN", message: "", status: 403 }), false);
  assert.equal(required(new Error("STEP_UP_REQUIRED")), false);
});

test("the factor is whichever the operator has", () => {
  const operator: Session = {
    id: "u1",
    email: "op@example.test",
    displayName: "Op",
    capabilities: [],
    twoFactor: true,
    hasPasskey: false,
    passwordChangeRequired: false,
    backend: "quarkino",
  };
  const factorOf = (session: Session | null) => {
    const { factor } = stepUpAgainst(null, session);
    return typeof factor === "function" ? factor() : factor;
  };
  assert.equal(factorOf(operator), "code");
  assert.equal(factorOf({ ...operator, twoFactor: false }), "password");
  assert.equal(factorOf(null), "password");
});

test("a refusal is handed to the dialog, with its wait, and an outage is thrown", async () => {
  const throttled = {
    code: "RATE_LIMITED",
    message: "Slow down.",
    status: 429,
    retryAfterSeconds: 30,
  };
  const refused = await stepUpAgainst(throttled).exchange({ password: "x" }, signal);
  assert.ok(!refused.granted);
  // Beside what the server said, the moment its wait ends, by this machine's clock.
  const { retryAt, ...error } = refused.error;
  assert.deepEqual(error, throttled);
  assert.ok((retryAt ?? 0) > Date.now());
  assert.deepEqual(await stepUpAgainst(null).exchange({ password: "x" }, signal), {
    granted: true,
  });

  const down = { code: "NETWORK_ERROR", message: "", status: 502 };
  await assert.rejects(
    stepUpAgainst(down).exchange({ password: "x" }, signal),
    (error: AppError) => error.status === 502 && error.message === "No answer.",
  );
});

test("a password refused for want of a code asks for the code", async () => {
  const outcome = await stepUpAgainst({
    code: "BAD_REQUEST",
    key: "security.code_invalid",
    message: "That code is not right.",
    status: 400,
  }).exchange({ password: "x" }, signal);
  assert.equal(outcome.granted, false);
  assert.equal(!outcome.granted && outcome.factor, "code");
});

test("a passkey is not offered without one to ask for, or without a browser that can", () => {
  const twoFactor: Session = {
    id: "u1",
    email: "op@example.test",
    displayName: "Op",
    capabilities: [],
    twoFactor: true,
    hasPasskey: false,
    passwordChangeRequired: false,
    backend: "quarkino",
  };
  // Node has no WebAuthn, so even an operator with a passkey is not offered it.
  assert.equal(stepUpAgainst(null, { ...twoFactor, hasPasskey: true }).passkey?.offered(), false);
  assert.equal(stepUpAgainst(null, { ...twoFactor, twoFactor: false }).passkey?.offered(), false);
});

test("a passkey is offered only to an operator the backend says has one enrolled", () => {
  const twoFactor: Session = {
    id: "u1",
    email: "op@example.test",
    displayName: "Op",
    capabilities: [],
    twoFactor: true,
    hasPasskey: false,
    passwordChangeRequired: false,
    backend: "quarkino",
  };
  const held = Object.getOwnPropertyDescriptor(globalThis, "PublicKeyCredential");
  // A browser that can answer with a passkey.
  Object.defineProperty(globalThis, "PublicKeyCredential", {
    configurable: true,
    value: { parseRequestOptionsFromJSON: () => ({}) },
  });
  try {
    assert.equal(stepUpAgainst(null, { ...twoFactor, hasPasskey: true }).passkey?.offered(), true);
    assert.equal(stepUpAgainst(null, twoFactor).passkey?.offered(), false, "a code only");
    assert.equal(stepUpAgainst(null, null).passkey?.offered(), false, "nobody signed in");
  } finally {
    if (held) Object.defineProperty(globalThis, "PublicKeyCredential", held);
    else delete (globalThis as { PublicKeyCredential?: unknown }).PublicKeyCredential;
  }
});

test("an account the server says has no passkey is a refusal the dialog shows", async () => {
  const none = {
    code: "BAD_REQUEST",
    key: "security.no_passkeys",
    message: "This account has no passkey.",
    status: 400,
  };
  const outcome = await stepUpAgainst(none).passkey!.prove(signal);
  assert.deepEqual(outcome, { granted: false, error: none });
});
