/**
 * The error adapter against every failure the spec documents.
 *
 * Enumerated, for the same reason as the pagination suite: the list this
 * replaces was `[400, 401, 403, 404, 409, 422, 429, 500, 503]`, typed once and
 * connected to nothing. It happened to be right. Nothing kept it right.
 *
 * `data-layer`'s rule is that a screen speaks `AppError` and never learns
 * which backend answered, so these tests assert both halves: every documented
 * status normalises, and the result carries nothing but the normalised fields.
 */
import assert from "node:assert/strict";
import test from "node:test";

import { quarkinoAdapter } from "../../src/lib/api/adapters/quarkino.ts";
import {
  TRANSPORT_ERROR,
  errorKindOf,
  isAppError,
  type AppError,
} from "../../src/lib/api/app-error.ts";
import { ApiClient } from "../../src/lib/api/transport.ts";
import { documentedFailureStatuses, type Backend } from "../support/specs.ts";

const FALLBACK = "Something went wrong.";

const ADAPTERS = { quarkino: quarkinoAdapter } as const;

/** The backend's documented envelope, as its own spec describes it. */
function envelope(status: number) {
  return { error: { code: `E${status}`, message: "The server refused." } };
}

for (const backend of Object.keys(ADAPTERS) as Backend[]) {
  const statuses = documentedFailureStatuses(backend);

  test(`${backend}: every documented failure status normalises`, () => {
    assert.ok(statuses.length > 0, `no failure statuses found in the ${backend} spec at all`);

    for (const status of statuses) {
      const error = ADAPTERS[backend].toAppError(envelope(status), status, FALLBACK);

      assert.ok(isAppError(error), `${backend} ${status}: not an AppError`);
      assert.equal(error.status, status, `${backend} ${status}: status was rewritten`);
      assert.equal(
        error.code,
        `E${status}`,
        `${backend} ${status}: the server's own code was lost`,
      );
      assert.equal(
        error.message,
        "The server refused.",
        `${backend} ${status}: the server's own words were replaced by the fallback`,
      );
    }
  });

  test(`${backend}: a response that is not the documented envelope is malformed, not a crash`, () => {
    // A gateway between the panel and the backend answers HTML. The status
    // line still says 502, and the body says nothing the adapter can read.
    for (const body of ["<html>502 Bad Gateway</html>", null, [], 42, {}]) {
      const error = ADAPTERS[backend].toAppError(body, 502, FALLBACK);
      assert.equal(
        error.code,
        TRANSPORT_ERROR.MALFORMED,
        `${backend}: ${JSON.stringify(body)} should be malformed`,
      );
      assert.equal(error.message, FALLBACK);
      assert.equal(error.status, 502);
    }
  });
}

test("a normalised error carries the normalised fields and nothing else", () => {
  // `data-layer`'s isolation rule, asserted rather than described. A screen
  // that could find the envelope's own keys would grow a branch on them, and
  // that branch is what a fork cannot take with it.
  const error = quarkinoAdapter.toAppError(envelope(422), 422, FALLBACK);

  assert.deepEqual(Object.keys(error).sort(), ["code", "message", "status"]);
  // Quarkino sends no request id, so none is invented. A screen reads it only
  // if it is there.
  assert.equal(error.requestId, undefined);
});

test("nothing outside the allowlist survives normalisation, at any status", () => {
  // A stack trace or an internal field beside the documented ones must not
  // reach a screen, and the allowlist is what stops it — so this is checked
  // across every documented failure rather than on one example.
  for (const status of documentedFailureStatuses("quarkino")) {
    const error = quarkinoAdapter.toAppError(
      {
        error: {
          code: `E${status}`,
          message: "Nope.",
          debug: "Error: at Object.<anonymous> (/srv/app/handler.js:42:11)",
          stack: "…",
          internal: { query: "SELECT * FROM users" },
        },
        debug: "Error: at Object.<anonymous> (/srv/app/handler.js:42:11)",
      },
      status,
      FALLBACK,
    );

    const serialised = JSON.stringify(error);
    assert.ok(!serialised.includes("handler.js"), `${status}: a stack trace reached the AppError`);
    assert.ok(!serialised.includes("SELECT"), `${status}: an internal field reached the AppError`);
    assert.equal("debug" in error, false, `${status}: debug survived`);
  }
});

/**
 * A 429 with its `Retry-After`, and without one, through the whole
 * pipeline rather than the adapter alone — the adapter reads an envelope and
 * never sees a header, so the half that can be lost is the transport's.
 *
 * Both ways. Quarkino's fourteen 429s declare no header. Whether they send
 * one in practice is the open question on the issue, and the answer must not
 * matter here.
 */
for (const backend of Object.keys(ADAPTERS) as Backend[]) {
  test(`${backend}: a 429 carries its wait when the header does, and only then`, async () => {
    assert.ok(
      documentedFailureStatuses(backend).includes(429),
      `${backend} no longer documents a 429 — this test is about nothing`,
    );
    for (const [retryAfter, expected] of [
      ["30", 30],
      [null, undefined],
    ] as const) {
      const api = new ApiClient({
        baseUrl: "https://api.example.test",
        adapter: ADAPTERS[backend],
        transport: async () => ({
          ok: false,
          status: 429,
          body: envelope(429),
          retryAfter,
        }),
        fallbackMessage: FALLBACK,
      });
      await assert.rejects(api.request({ method: "POST", path: "/login" }), (error: AppError) => {
        assert.equal(error.status, 429);
        assert.equal(error.code, "E429", "the server's own code was lost");
        assert.equal(error.retryAfterSeconds, expected, `with Retry-After: ${retryAfter}`);
        return true;
      });
    }
  });
}

test("a switched-off feature is told apart from a record that is gone", async () => {
  const off = quarkinoAdapter.toAppError(
    { error: { code: "NOT_FOUND", key: "feature.not_found", message: "Not found." } },
    404,
    FALLBACK,
  );
  assert.equal(off.switchedOff, true);
  assert.equal(errorKindOf(off), "switched-off");
  const gone = quarkinoAdapter.toAppError(
    { error: { code: "NOT_FOUND", key: "order.not_found", message: "Not found." } },
    404,
    FALLBACK,
  );
  assert.equal(gone.switchedOff, undefined);
  assert.equal(errorKindOf(gone), "not-found");
  assert.equal(errorKindOf({ status: 403 }), "forbidden");
  assert.equal(errorKindOf({ status: 500 }), "error");
});
