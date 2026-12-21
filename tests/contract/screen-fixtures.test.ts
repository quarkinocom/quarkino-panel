/**
 * What the screens' fixtures answer, held against the contract, for the same
 * reason `fixtures.test.ts` holds the sign-in's.
 */
import assert from "node:assert/strict";
import test from "node:test";

import { createScreenFixtures } from "../../src/lib/api/fixtures/screens.ts";
import * as operations from "../../src/lib/api/generated/quarkino-operations.ts";
import type { Operation } from "../../src/lib/api/operations.ts";
import { fillPath } from "../../src/lib/pages/schema.ts";
import { answerOffences } from "../support/contract.ts";

interface Exchange {
  operation: Operation;
  params?: Record<string, string>;
  body?: Record<string, unknown>;
  query?: Record<string, string>;
  status?: number;
}

const code = { code: "123456" };
const EXCHANGES: Exchange[] = [
  { operation: operations.listCurrencies },
  { operation: operations.getCurrency, params: { code: "EUR" } },
  { operation: operations.getCurrency, params: { code: "XXX" }, status: 404 },
  {
    operation: operations.createCurrency,
    body: { code: "GBP", name: "Pound", symbol: "£" },
    status: 201,
  },
  { operation: operations.createCurrency, body: { code: "EUR" }, status: 409 },
  { operation: operations.updateCurrency, params: { code: "EUR" }, body: { isDefault: true } },
  {
    operation: operations.updateCurrency,
    params: { code: "EUR" },
    body: { isActive: false },
    status: 409,
  },
  { operation: operations.listCurrencyRates, params: { code: "USD" } },
  {
    operation: operations.recordCurrencyRate,
    params: { code: "USD" },
    body: { toCode: "EUR", rate: "0.93" },
    status: 201,
  },
  { operation: operations.getAdminAccount },
  { operation: operations.updateAdminAccount, body: { panelLocale: "fa" } },
  {
    operation: operations.updateAdminAccount,
    body: { newPassword: "long enough", currentPassword: "nope" },
    status: 401,
  },
  { operation: operations.getMyTwoFactorStatus },
  { operation: operations.beginMyTwoFactorSetup },
  { operation: operations.enableMyTwoFactor, body: { code: "1" }, status: 400 },
  { operation: operations.enableMyTwoFactor, body: code },
  { operation: operations.regenerateMyRecoveryCodes, body: code },
  { operation: operations.disableMyTwoFactor, body: code },
  { operation: operations.listMyPasskeys },
  { operation: operations.beginMyPasskeyRegistration },
  { operation: operations.finishMyPasskeyRegistration, body: { token: "t", response: {} } },
  { operation: operations.deleteMyPasskey, params: { id: "pk_1" } },
  { operation: operations.deleteMyPasskey, params: { id: "pk_1" }, status: 404 },
  { operation: operations.listMyTrustedDevices },
  { operation: operations.revokeMyTrustedDevice, params: { id: "td_1" } },
  { operation: operations.revokeAllMyTrustedDevices },
  { operation: operations.listMySessions },
  { operation: operations.revokeMySession, params: { id: "ses_3" }, status: 404 },
  { operation: operations.revokeMySession, params: { id: "ses_2" } },
  { operation: operations.revokeMyOtherSessions },
  { operation: operations.listMySecurityActivity },
  { operation: operations.listMyLoginHistory },
  { operation: operations.listMyNotificationPreferences },
  {
    operation: operations.updateMyNotificationPreferences,
    body: { preferences: [{ groupKey: "case_progress", channelKind: "sms", enabled: true }] },
  },
  { operation: operations.listMyPreferences },
  { operation: operations.updateMyPreferences, body: { "notifications.product_news": true } },
];

test("every answer has the shape the contract gives it", () => {
  // One memory through all of them, as a page has.
  const answer = createScreenFixtures();
  for (const { operation, params = {}, body, query, status = 200 } of EXCHANGES) {
    const path = fillPath(operation.path, params);
    const given = answer({ method: operation.method, path, body, query }, "en");
    assert.ok(given, `nothing answers ${operation.id}`);
    assert.equal(given.status, status, operation.id);
    assert.deepEqual(
      answerOffences("quarkino", operation.method, operation.path, status, given.body),
      [],
      operation.id,
    );
  }
});

test("a list is searched, sorted and paged", () => {
  const answer = createScreenFixtures();
  const codes = (query: Record<string, string>) => {
    const given = answer({ method: "GET", path: operations.listCurrencies.path, query }, "en")!;
    return (given.body as { currencies: { code: string }[] }).currencies.map((row) => row.code);
  };
  assert.deepEqual(codes({ sort: "code" }), ["AED", "EUR", "IRT", "USD"]);
  assert.deepEqual(codes({ sort: "-code", pageSize: "2", page: "2" }), ["EUR", "AED"]);
  assert.deepEqual(codes({ q: "dollar" }), ["USD"]);
});

test("a path that is no screen's is left to whoever is next", () => {
  assert.equal(createScreenFixtures()({ method: "GET", path: "/admin/users" }, "en"), null);
});
