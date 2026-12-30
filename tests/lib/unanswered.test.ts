/**
 * Whether a write may be pressed again as a question about the first one. Told
 * wrongly, money is sent back twice, or an operator is told to try what the
 * gateway already refused.
 */
import assert from "node:assert/strict";
import test from "node:test";

import { quarkinoAdapter } from "../../src/lib/api/adapters/quarkino.ts";
import { isUnanswered } from "../../src/lib/api/app-error.ts";

const told = (status: number, key?: string) =>
  quarkinoAdapter.toAppError({ error: { code: "X", key, message: "Said." } }, status, "No answer.");

test("no answer, and one no backend signed, are unanswered", () => {
  assert.equal(isUnanswered(new TypeError("Failed to fetch")), true);
  assert.equal(isUnanswered({ code: "NETWORK_ERROR", message: "", status: 0 }), true);
  assert.equal(isUnanswered(told(504)), true);
  assert.equal(isUnanswered(told(500, "error.internal")), true);
});

test("a refusal that has a name is an answer, whatever its status", () => {
  for (const [status, key] of [
    [502, "order_payment.refund_refused"],
    [502, "order_payment.refund_refused_in_part"],
    [502, "order_payment.refund_unanswered"],
    [503, "database.took_too_long"],
    [409, "common.changed_since_read"],
  ] as const) {
    assert.equal(isUnanswered(told(status, key)), false, key);
  }
});

test("a write over a newer version says so", () => {
  assert.equal(told(409, "common.changed_since_read").changedSinceRead, true);
  assert.equal(told(409, "order.closed").changedSinceRead, undefined);
});
