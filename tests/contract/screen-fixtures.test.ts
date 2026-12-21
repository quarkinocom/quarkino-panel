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
  { operation: operations.listRoles },
  { operation: operations.listGrantableCapabilities },
  { operation: operations.listPermissions },
  { operation: operations.explainPermission, query: { permission: "entries.publish" } },
  { operation: operations.explainPermission, query: { permission: "roles.view" } },
  { operation: operations.getRole, params: { id: "role_support" } },
  { operation: operations.getRole, params: { id: "nope" }, status: 404 },
  { operation: operations.createRole, body: { key: "coupon_team", name: "Coupons" }, status: 201 },
  { operation: operations.createRole, body: { key: "support", name: "Support" }, status: 409 },
  { operation: operations.updateRole, params: { id: "role_support" }, body: { name: "Help" } },
  {
    operation: operations.setRoleCapabilities,
    params: { id: "role_content_editor" },
    body: { capabilities: ["content:manage"] },
  },
  {
    operation: operations.setRoleCapabilities,
    params: { id: "role_content_editor" },
    body: { capabilities: ["instance:manage"] },
    status: 403,
  },
  { operation: operations.deleteRole, params: { id: "role_content_editor" }, status: 409 },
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
  { operation: operations.listFeatures },
  { operation: operations.updateFeature, params: { key: "sms" }, body: { enabled: true } },
  { operation: operations.updateFeature, params: { key: "auth" }, body: {}, status: 409 },
  { operation: operations.updateFeature, params: { key: "nope" }, body: {}, status: 404 },
  { operation: operations.listDivisions, query: { parentId: "" } },
  { operation: operations.searchDivisions, query: { q: "teh" } },
  { operation: operations.searchDivisions, status: 400 },
  { operation: operations.getDivision, params: { id: "div_3" } },
  { operation: operations.getDivision, params: { id: "nope" }, status: 404 },
  {
    operation: operations.createDivision,
    body: { name: "Pakdasht", level: "CITY", parentId: "div_3" },
    status: 201,
  },
  { operation: operations.createDivision, body: { name: "Iraq", level: "COUNTRY" }, status: 400 },
  {
    operation: operations.createDivision,
    body: { name: "Rey", level: "CITY", parentId: "div_3" },
    status: 409,
  },
  { operation: operations.updateDivision, params: { id: "div_3" }, body: { name: "Teheran" } },
  { operation: operations.moveDivision, params: { id: "div_3" }, body: { parentId: "div_1" } },
  {
    operation: operations.moveDivision,
    params: { id: "div_2" },
    body: { parentId: "div_2" },
    status: 400,
  },
  {
    operation: operations.reorderDivisions,
    body: { parentId: "div_3", orderedIds: ["div_5", "div_4"] },
  },
  {
    operation: operations.setDivisionTranslation,
    params: { id: "div_3", locale: "fa" },
    body: { name: "تهران" },
  },
  { operation: operations.deleteDivision, params: { id: "div_3" }, status: 400 },
  { operation: operations.listSettings, query: { group: "general" } },
  { operation: operations.getSetting, params: { key: "site_name" } },
  {
    operation: operations.createSetting,
    body: { key: "season", label: "Season", group: "loyalty", type: "TEXT", value: "spring" },
    status: 201,
  },
  { operation: operations.createSetting, body: { key: "site_name" }, status: 409 },
  { operation: operations.updateSetting, params: { key: "site_name" }, body: { value: "Shop" } },
  {
    operation: operations.updateSetting,
    params: { key: "commerce_low_stock_threshold" },
    body: { value: 500 },
    status: 422,
  },
  { operation: operations.deleteSettingOverride, params: { key: "site_name" } },
  { operation: operations.getSystemInfo },
  { operation: operations.listSystemQueues },
  { operation: operations.listSystemQueueFailedJobs, params: { queue: "exports" } },
  { operation: operations.listSystemQueueFailedJobs, params: { queue: "nope" }, status: 404 },
  {
    operation: operations.retrySystemQueueFailedJob,
    params: { queue: "exports", jobId: "4182" },
    status: 202,
  },
  { operation: operations.listSystemExtensionPoints },
  { operation: operations.listUploadPolicies },
  { operation: operations.getUploadPolicy, params: { id: "upl_1" } },
  {
    operation: operations.createUploadPolicy,
    body: { key: "press_kit", name: "Press kit", maxBytes: 1024 },
    status: 201,
  },
  {
    operation: operations.createUploadPolicy,
    body: { key: "launch_film", name: "Again", maxBytes: 1024 },
    status: 409,
  },
  {
    operation: operations.updateUploadPolicy,
    params: { id: "upl_3" },
    body: { name: "Launch films" },
  },
  {
    operation: operations.simulateUploadPolicy,
    params: { id: "upl_3" },
    body: { originalName: "a.mov", declaredMime: "video/quicktime", sizeBytes: 10 },
  },
  {
    operation: operations.regenerateUploadPolicyRenditions,
    params: { id: "upl_1" },
    status: 202,
  },
  { operation: operations.deleteUploadPolicy, params: { id: "upl_1" }, status: 409 },
  { operation: operations.listTermsDocuments },
  { operation: operations.getTermsDocument, params: { key: "terms" } },
  { operation: operations.getTermsDocument, params: { key: "nope" }, status: 404 },
  {
    operation: operations.createTermsDocument,
    body: { key: "returns", title: "Returns" },
    status: 201,
  },
  {
    operation: operations.createTermsDocument,
    body: { key: "terms", title: "Again" },
    status: 409,
  },
  {
    operation: operations.updateTermsDocument,
    params: { key: "terms" },
    body: { isRequired: false },
  },
  {
    operation: operations.createTermsDocumentVersion,
    params: { key: "returns" },
    body: { bodies: { en: "Thirty days." } },
    status: 201,
  },
  {
    operation: operations.updateTermsDocumentVersion,
    params: { key: "returns", version: "1" },
    body: { bodies: { en: "Fourteen days." } },
  },
  {
    operation: operations.publishTermsDocumentVersion,
    params: { key: "returns", version: "1" },
  },
  {
    operation: operations.updateTermsDocumentVersion,
    params: { key: "returns", version: "1" },
    body: { bodies: { en: "Seven days." } },
    status: 409,
  },
  { operation: operations.setFeatures, body: { features: { reviews: false, shipping: false } } },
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

// A 204 has no shape for the test above to hold it to: only that it says nothing.
test("what is deleted is answered with nothing, and is gone", () => {
  const answer = createScreenFixtures();
  for (const [operation, params] of [
    [operations.deleteDivision, { id: "div_4" }],
    [operations.deleteSetting, { key: "loyalty_season" }],
    [operations.deleteUploadPolicy, { id: "upl_3" }],
  ] as const) {
    const asked = { method: operation.method, path: fillPath(operation.path, params) };
    const given = answer(asked, "en");
    assert.deepEqual([given?.status, given?.body], [204, null], operation.id);
    assert.equal(answer(asked, "en")?.status, 404, operation.id);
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
