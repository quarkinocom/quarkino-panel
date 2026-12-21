/**
 * The error envelope, everything that never became one, and the stack trace
 * that must not reach a screen.
 *
 * The status codes come from the spec rather than from a list somebody
 * remembered: Quarkino declares 400 · 401 · 403 · 404 · 409 · 410 · 413 · 415 ·
 * 422 · 428 · 429 · 503 — and **no 500 at all**. The issue's list omitted 410
 * and 428; they are covered here because the spec has them.
 */
import test from "node:test";
import assert from "node:assert/strict";

import {
  RETRY_AFTER_CAP_SECONDS,
  TRANSPORT_ERROR,
  flattenFields,
  isAppError,
  normaliseTransportError,
  retryAfterSeconds,
  withRetryAfter,
} from "../../src/lib/api/app-error.ts";
import { quarkinoAdapter } from "../../src/lib/api/adapters/quarkino.ts";

const FALLBACK = "Something went wrong.";

/* ---- The envelope ------------------------------------------------------ */

test("Quarkino's nested envelope becomes an AppError", () => {
  const error = quarkinoAdapter.toAppError(
    { error: { code: "UNAUTHORIZED", message: "Missing or invalid access token." } },
    401,
    FALLBACK,
  );

  assert.deepEqual(error, {
    code: "UNAUTHORIZED",
    message: "Missing or invalid access token.",
    status: 401,
  });
});

/**
 * Superseded by `tests/contract/errors.test.ts`.
 *
 * What stood here hand-listed the status codes:
 * `[400, 401, 403, 404, 409, 422, 429, 500, 503]` and a second list. It was
 * right, and nothing connected it to the spec it claimed to describe — so a
 * regenerated spec would have left it passing while describing the previous
 * contract. An earlier issue drives the same assertions from the spec itself.
 */

test("the status comes from the transport, not from the body", () => {
  // A body that carries a status of its own does not get to rewrite it: HTTP
  // is the one that actually happened.
  const error = quarkinoAdapter.toAppError(
    { status: 200, error: { code: "CONFLICT", message: "x" } },
    409,
    FALLBACK,
  );
  assert.equal(error.status, 409);
});

/* ---- The stack trace (AC 3) -------------------------------------------- */

test("a debug stack trace never reaches the AppError", () => {
  const error = quarkinoAdapter.toAppError(
    {
      error: {
        code: "INTERNAL",
        message: "Something failed.",
        debug: "Error: connect ECONNREFUSED 10.0.0.4:5432\n    at TCPConnectWrap.afterConnect",
      },
    },
    500,
    FALLBACK,
  );

  assert.equal("debug" in error, false);
  assert.equal(
    JSON.stringify(error).includes("ECONNREFUSED"),
    false,
    "the stack trace survived somewhere in the error",
  );
  assert.equal(JSON.stringify(error).includes("10.0.0.4"), false, "an internal address leaked");
});

test("nothing unexpected in the envelope is carried through", () => {
  // Built from an allowlist rather than spread, so a field nobody has seen yet
  // cannot arrive on a screen. `debug` was the known one; this is the rest.
  const error = quarkinoAdapter.toAppError(
    {
      error: {
        code: "INTERNAL",
        message: "x",
        debug: "trace",
        stack: "also a trace",
        query: "SELECT * FROM users WHERE token = 'abc'",
        internalHost: "db-primary.internal",
      },
      reqId: "r",
    },
    500,
    FALLBACK,
  );

  assert.deepEqual(Object.keys(error).sort(), ["code", "message", "status"]);
});

/* ---- Field errors (AC 5) ------------------------------------------------ */

test("Quarkino's documented flat field map maps straight through", () => {
  const error = quarkinoAdapter.toAppError(
    {
      error: {
        code: "VALIDATION_FAILED",
        message: "Check the form.",
        details: { fields: { email: 'must match format "email"', name: "is required" } },
      },
    },
    422,
    FALLBACK,
  );
  assert.deepEqual(error.fields, {
    email: 'must match format "email"',
    name: "is required",
  });
});

test("nested field errors become dotted paths, for GROUP fields", () => {
  // `schema-forms` recurses into GROUP and needs to address the input that
  // failed. `details` is `additionalProperties: true`, so the shape that
  // arrives is not pinned and reading several is the honest posture.
  const error = quarkinoAdapter.toAppError(
    {
      error: {
        code: "VALIDATION_FAILED",
        message: "x",
        details: { fields: { address: { city: "is required", postcode: "is too short" } } },
      },
    },
    422,
    FALLBACK,
  );
  assert.deepEqual(error.fields, {
    "address.city": "is required",
    "address.postcode": "is too short",
  });
});

test("a list of records addresses each by index", () => {
  const fields = flattenFields({ items: [{ sku: "is taken" }, { sku: "is required" }] });
  assert.deepEqual(fields, { "items.0.sku": "is taken", "items.1.sku": "is required" });
});

test("several messages for one field keep the first", () => {
  const fields = flattenFields({ email: ["is required", "must be an email"] });
  assert.deepEqual(fields, { email: "is required" });
});

test("field values are rebuilt as strings, never passed through", () => {
  // A details payload carrying an object where a message was expected must not
  // arrive at a form input still being one.
  const fields = flattenFields({ age: 42, active: true, nested: { deep: "msg" } });
  assert.deepEqual(fields, { age: "42", active: "true", "nested.deep": "msg" });
  for (const value of Object.values(fields ?? {})) {
    assert.equal(typeof value, "string");
  }
});

test("the refusal's key survives, and details' other members are not field errors", () => {
  const error = quarkinoAdapter.toAppError(
    {
      error: {
        code: "RATE_LIMITED",
        key: "error.rate_limited",
        message: "Slow down.",
        details: { retryAfterSeconds: 12, fieldKeys: { email: "validation.format" } },
      },
    },
    429,
    FALLBACK,
  );
  assert.equal(error.key, "error.rate_limited");
  assert.equal(error.retryAfterSeconds, 12);
  assert.equal("fields" in error, false);
});

test("details that carry no field errors leave fields absent", () => {
  const error = quarkinoAdapter.toAppError(
    { error: { code: "X", message: "x", details: {} } },
    400,
    FALLBACK,
  );
  assert.equal("fields" in error, false);
  assert.equal(flattenFields("a string"), undefined);
  assert.equal(flattenFields(null), undefined);
});

/* ---- Transport failures (AC 6) ------------------------------------------ */

test("a network failure is the same kind of thing as a 500", () => {
  const error = normaliseTransportError(new TypeError("Failed to fetch"), FALLBACK);
  assert.ok(isAppError(error));
  assert.equal(error.code, TRANSPORT_ERROR.NETWORK);
  assert.equal(error.status, 0);
});

test("an abort or a deadline is a timeout", () => {
  for (const name of ["AbortError", "TimeoutError"]) {
    const cause = Object.assign(new Error("aborted"), { name });
    assert.equal(normaliseTransportError(cause, FALLBACK).code, TRANSPORT_ERROR.TIMEOUT);
  }
});

test("a thrown value's own text is never used as the message", () => {
  // It is not localised, and on some runtimes it carries the URL — which is how
  // a token in a query string reaches a screenshot.
  const cause = new TypeError("Failed to fetch https://api.example.com/x?token=SECRET");
  const error = normaliseTransportError(cause, FALLBACK);
  assert.equal(error.message, FALLBACK);
  assert.equal(JSON.stringify(error).includes("SECRET"), false);
});

test("a non-JSON response is malformed, not a crash", () => {
  for (const body of [null, undefined, "<html>502 Bad Gateway</html>", 42, []]) {
    for (const adapter of [quarkinoAdapter]) {
      const error = adapter.toAppError(body, 502, FALLBACK);
      assert.ok(isAppError(error), `${adapter.name} on ${JSON.stringify(body)}`);
      assert.equal(error.code, TRANSPORT_ERROR.MALFORMED);
      assert.equal(error.message, FALLBACK);
      assert.equal(error.status, 502);
    }
  }
});

test("an envelope with a message but no code still has a code to branch on", () => {
  // AC 7 only works if there is always one. A caller that has to check whether
  // a code exists before switching has been handed the problem back.
  const error = quarkinoAdapter.toAppError(
    { error: { message: "Something failed." } },
    500,
    FALLBACK,
  );
  assert.equal(error.code, TRANSPORT_ERROR.UNKNOWN);
  assert.equal(error.message, "Something failed.");
});

test("every path out of the normaliser produces a non-empty code", () => {
  const bodies: unknown[] = [
    null,
    {},
    { error: {} },
    { status: "error" },
    { error: { code: "", message: "" } },
    "text",
  ];
  for (const body of bodies) {
    for (const adapter of [quarkinoAdapter]) {
      const error = adapter.toAppError(body, 500, FALLBACK);
      assert.equal(typeof error.code, "string");
      assert.notEqual(error.code, "", `${adapter.name} on ${JSON.stringify(body)}`);
      assert.notEqual(error.message.trim(), "");
    }
  }
});

/*
 * Two edges of the envelope reader that no test held — mutation testing
 * changed an `&&` to `||` and a `!` away, and every test reaching the adapters
 * still passed.
 */
for (const [name, adapter, wrap] of [
  ["Quarkino", quarkinoAdapter, (inner: Record<string, unknown>) => ({ error: inner })],
] as const) {
  test(`${name}: a code that is not a string is no code at all`, () => {
    const error = adapter.toAppError(wrap({ code: 42, message: "Refused." }), 409, "fallback");
    assert.equal(error.code, TRANSPORT_ERROR.UNKNOWN);
    assert.equal(error.message, "Refused.");
  });

  test(`${name}: a code without a message is still the envelope, told in the panel's words`, () => {
    const error = adapter.toAppError(wrap({ code: "CONFLICT" }), 409, "fallback");
    // Not MALFORMED: the backend said what went wrong, and only the sentence
    // is missing — which is exactly what the fallback message is for.
    assert.equal(error.code, "CONFLICT");
    assert.equal(error.message, "fallback");
  });
}

/* ---- How long to wait -------------------------------------------- */

const NOW = Date.parse("2026-09-24T10:00:00Z");

test("Retry-After in seconds is read as seconds", () => {
  assert.equal(retryAfterSeconds("30", NOW), 30);
  assert.equal(retryAfterSeconds(" 120 ", NOW), 120);
});

test("Retry-After as an HTTP-date is the seconds until it, rounded up", () => {
  assert.equal(retryAfterSeconds("Thu, 24 Sep 2026 10:00:30 GMT", NOW), 30);
  // Half a second early re-enables a button into the attempt that extends
  // the lockout, so a fraction is a whole second more.
  assert.equal(retryAfterSeconds("Thu, 24 Sep 2026 10:00:30 GMT", NOW + 500), 30);
});

test("a wait that is over, or a header that is neither form, is no wait", () => {
  for (const header of [
    "0",
    "Thu, 24 Sep 2026 09:59:00 GMT",
    "1.5",
    "-3",
    "30s",
    "soon",
    // `Date.parse` reads an ISO day; an HTTP-date is never written that way.
    "2026-09-25",
    "",
    null,
    undefined,
  ]) {
    assert.equal(retryAfterSeconds(header, NOW), undefined, String(header));
  }
});

test("a wait longer than the cap is the cap", () => {
  assert.equal(retryAfterSeconds("86400", NOW), RETRY_AFTER_CAP_SECONDS);
  assert.equal(retryAfterSeconds("Fri, 25 Sep 2026 10:00:00 GMT", NOW), RETRY_AFTER_CAP_SECONDS);
});

test("the wait rides on a 429 or a 503 and on nothing else", () => {
  const refused = { code: "TOO_MANY_REQUESTS", message: "", status: 429 };
  assert.equal(withRetryAfter(refused, "30", NOW).retryAfterSeconds, 30);
  assert.equal(withRetryAfter({ ...refused, status: 503 }, "30", NOW).retryAfterSeconds, 30);
  // On a redirect it means how long before following, which is not "wait".
  assert.equal(withRetryAfter({ ...refused, status: 301 }, "30", NOW).retryAfterSeconds, undefined);
  // Without the header the error is the one it was, not a copy with a hole.
  assert.equal(withRetryAfter(refused, null, NOW), refused);
  // And the original is never changed under whoever else holds it.
  withRetryAfter(refused, "30", NOW);
  assert.equal("retryAfterSeconds" in refused, false);
});
