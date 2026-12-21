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
const negar = { id: "usr_negar" };
const spring = { id: "ent_1" };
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
  { operation: operations.listUsers, query: { role: "ADMIN" } },
  { operation: operations.getUser, params: negar },
  { operation: operations.getUser, params: { id: "nope" }, status: 404 },
  { operation: operations.createUser, body: { email: "new@example.com" }, status: 201 },
  { operation: operations.createUser, body: { email: "negar@example.com" }, status: 409 },
  { operation: operations.updateUser, params: negar, body: { firstName: "Negar" } },
  { operation: operations.changeUserEmail, params: negar, body: { email: "n@example.com" } },
  {
    operation: operations.changeUserRole,
    params: negar,
    body: { role: "ADMIN", password: "long enough" },
  },
  { operation: operations.deactivateUser, params: negar },
  { operation: operations.activateUser, params: negar },
  { operation: operations.unlinkUserIdentity, params: { ...negar, provider: "google" } },
  {
    operation: operations.unlinkUserIdentity,
    params: { ...negar, provider: "google" },
    status: 404,
  },
  { operation: operations.listUserRoles, params: negar },
  {
    operation: operations.updateUserRoleGrant,
    params: { ...negar, roleId: "role_support" },
    body: { expiresAt: null },
  },
  {
    operation: operations.replaceUserRoles,
    params: negar,
    body: { roleIds: ["role_support", "role_content_editor"] },
  },
  { operation: operations.listUserSessions, params: negar },
  { operation: operations.revokeUserSession, params: { ...negar, sessionId: "use_2" } },
  { operation: operations.revokeAllUserSessions, params: negar },
  { operation: operations.listUserActivity, params: negar },
  {
    operation: operations.getRecordHistory,
    params: { targetType: "user", targetId: "usr_negar" },
  },
  { operation: operations.listRemarks, params: { targetType: "user", targetId: "usr_negar" } },
  { operation: operations.listPrivacyRequests },
  { operation: operations.listIpBlocks },
  { operation: operations.listIpBlocks, query: { active: "false", ids: "blk_3" } },
  { operation: operations.getIpBlockOverview },
  {
    operation: operations.createIpBlock,
    body: { cidr: "203.0.113.0/24", expiresAt: "2099-01-01T00:00:00.000Z", reason: "Again" },
    status: 201,
  },
  {
    operation: operations.createIpBlock,
    body: { expiresAt: "2099-01-01T00:00:00.000Z", reason: "No target" },
    status: 400,
  },
  { operation: operations.liftIpBlock, params: { id: "blk_1" }, body: { note: "An office" } },
  { operation: operations.liftIpBlock, params: { id: "blk_1" }, body: {}, status: 409 },
  { operation: operations.listLoginAttempts, query: { success: "false" } },
  { operation: operations.listSensitiveActions },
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
  { operation: operations.listServiceClients },
  { operation: operations.getServiceClient, params: { id: "sc_1" } },
  { operation: operations.getServiceClient, params: { id: "sc_x" }, status: 404 },
  {
    operation: operations.createServiceClient,
    body: { key: "billing", name: "Billing" },
    status: 201,
  },
  { operation: operations.createServiceClient, body: { key: "billing", name: "x" }, status: 409 },
  {
    operation: operations.updateServiceClient,
    params: { id: "sc_2" },
    body: { status: "DISABLED" },
  },
  {
    operation: operations.issueServiceClientKey,
    params: { id: "sc_2" },
    body: { label: "Second" },
    status: 201,
  },
  { operation: operations.issueServiceClientKey, params: { id: "sc_1" }, body: {}, status: 409 },
  { operation: operations.revokeServiceClientKey, params: { id: "sc_1", keyId: "sck_1" } },
  { operation: operations.listProfileFields },
  { operation: operations.getProfileField, params: { id: "pf_company_name" } },
  { operation: operations.getProfileField, params: { id: "pf_x" }, status: 404 },
  {
    operation: operations.createProfileField,
    body: { key: "shirt_size", type: "select", label: "Shirt size" },
    status: 201,
  },
  {
    operation: operations.createProfileField,
    body: { key: "national_id", type: "text", label: "x" },
    status: 409,
  },
  {
    operation: operations.updateProfileField,
    params: { id: "pf_birth_date" },
    body: { label: "Born" },
  },
  { operation: operations.deactivateProfileField, params: { id: "pf_birth_date" } },
  { operation: operations.listOrganizations },
  { operation: operations.getOrganization, params: { id: "org_north" } },
  { operation: operations.getOrganization, params: { id: "org_x" }, status: 404 },
  { operation: operations.createOrganization, body: { key: "east", name: "East" }, status: 201 },
  { operation: operations.createOrganization, body: { key: "north", name: "x" }, status: 409 },
  { operation: operations.updateOrganization, params: { id: "org_north" }, body: { name: "N" } },
  { operation: operations.deleteOrganization, params: { id: "org_north" }, status: 409 },
  { operation: operations.deleteOrganization, params: { id: "org_south" } },
  { operation: operations.listOrganizationMembers, params: { id: "org_north" } },
  {
    operation: operations.updateOrganizationMember,
    params: { id: "org_north", userId: "user_ali" },
    body: { status: "ACTIVE" },
  },
  {
    operation: operations.removeOrganizationMember,
    params: { id: "org_north", userId: "user_amir" },
  },
  { operation: operations.listOrganizationInvitations, params: { id: "org_north" } },
  {
    operation: operations.createOrganizationInvitation,
    params: { id: "org_north" },
    body: { email: "new@example.test" },
    status: 201,
  },
  {
    operation: operations.revokeOrganizationInvitation,
    params: { id: "org_north", invitationId: "inv_2" },
  },
  { operation: operations.listStorefrontKeys, params: { id: "org_north" } },
  {
    operation: operations.issueStorefrontKey,
    params: { id: "org_north" },
    body: { label: "v2" },
    status: 201,
  },
  { operation: operations.revokeStorefrontKey, params: { id: "org_north", keyId: "sfk_1" } },
  { operation: operations.listContentTypes },
  { operation: operations.listSpecForms },
  { operation: operations.listTaxonomies },
  { operation: operations.getTaxonomy, params: { id: "tax_cat" } },
  { operation: operations.getTaxonomy, params: { id: "nope" }, status: 404 },
  { operation: operations.createTaxonomy, body: { key: "colours", name: "Colours" }, status: 201 },
  { operation: operations.createTaxonomy, body: { key: "brands", name: "x" }, status: 409 },
  { operation: operations.updateTaxonomy, params: { id: "tax_cat" }, body: { name: "Shop" } },
  {
    operation: operations.createTaxonomyTerm,
    params: { id: "tax_cat" },
    body: { name: "Kettles", slug: "kettles" },
    status: 201,
  },
  {
    operation: operations.createTaxonomyTerm,
    params: { id: "tax_cat" },
    body: { name: "x", slug: "pans" },
    status: 409,
  },
  {
    operation: operations.updateTaxonomyTerm,
    params: { id: "tax_cat", termId: "term_pans" },
    body: { name: "Pan" },
  },
  {
    operation: operations.reorderTaxonomyTerms,
    params: { id: "tax_cat" },
    body: { orderedTermIds: ["term_gift", "term_home"], parentId: null },
  },
  {
    operation: operations.setTaxonomyTermTranslation,
    params: { id: "tax_cat", termId: "term_pans", locale: "fa" },
    body: { name: "تابه" },
  },
  { operation: operations.listMenus },
  { operation: operations.getMenu, params: { id: "menu_main" } },
  { operation: operations.getMenu, params: { id: "nope" }, status: 404 },
  { operation: operations.createMenu, body: { slug: "side", name: "Side" }, status: 201 },
  { operation: operations.createMenu, body: { slug: "main", name: "x" }, status: 409 },
  { operation: operations.updateMenu, params: { id: "menu_main" }, body: { isActive: false } },
  {
    operation: operations.addMenuItem,
    params: { id: "menu_main" },
    body: { label: "About", href: "/about" },
    status: 201,
  },
  {
    operation: operations.updateMenuItem,
    params: { id: "menu_main", itemId: "mi_blog" },
    body: { label: "News" },
  },
  {
    operation: operations.reorderMenuItems,
    params: { id: "menu_main" },
    body: { orderedItemIds: ["mi_shop", "mi_home"], parentId: null },
  },
  { operation: operations.listSubmissions },
  { operation: operations.getSubmission, params: { id: "lead_open" } },
  { operation: operations.getSubmission, params: { id: "nope" }, status: 404 },
  { operation: operations.markSubmissionRead, params: { id: "lead_new" }, body: { isRead: true } },
  {
    operation: operations.updateSubmissionStatus,
    params: { id: "lead_new" },
    body: { status: "CLOSED" },
  },
  {
    operation: operations.replyToSubmission,
    params: { id: "lead_new" },
    body: { body: "Hello" },
    status: 201,
  },
  { operation: operations.listSubmissions },
  { operation: operations.getSubmission, params: { id: "lead_open" } },
  { operation: operations.getSubmission, params: { id: "nope" }, status: 404 },
  { operation: operations.markSubmissionRead, params: { id: "lead_new" }, body: { isRead: true } },
  {
    operation: operations.updateSubmissionStatus,
    params: { id: "lead_new" },
    body: { status: "CLOSED" },
  },
  {
    operation: operations.replyToSubmission,
    params: { id: "lead_new" },
    body: { body: "Hello" },
    status: 201,
  },
  { operation: operations.listForms },
  { operation: operations.getForm, params: { id: "form_quote" } },
  { operation: operations.getForm, params: { id: "nope" }, status: 404 },
  { operation: operations.createForm, body: { slug: "fresh", title: "Fresh" }, status: 201 },
  { operation: operations.createForm, body: { slug: "quote", title: "x" }, status: 409 },
  { operation: operations.updateForm, params: { id: "form_event" }, body: { status: "PUBLISHED" } },
  { operation: operations.deleteForm, params: { id: "form_quote" }, status: 409 },
  { operation: operations.listFormFields },
  { operation: operations.getFormField, params: { id: "ff_kind" } },
  {
    operation: operations.createFormField,
    body: { key: "color", label: "Colour", type: "TEXT" },
    status: 201,
  },
  {
    operation: operations.createFormField,
    body: { key: "email", label: "x", type: "TEXT" },
    status: 409,
  },
  { operation: operations.updateFormField, params: { id: "ff_old" }, body: { isActive: true } },
  { operation: operations.deleteFormField, params: { id: "ff_name" }, status: 409 },
  { operation: operations.listUploadPolicies },
  { operation: operations.listLayoutTemplates },
  { operation: operations.getLayoutTemplate, params: { id: "lt_story" } },
  { operation: operations.getLayoutTemplate, params: { id: "nope" }, status: 404 },
  {
    operation: operations.createLayoutTemplate,
    body: { key: "fresh", name: "Fresh", rows: [{ shape: "6-6" }] },
    status: 201,
  },
  { operation: operations.createLayoutTemplate, body: { key: "plain", name: "x" }, status: 409 },
  {
    operation: operations.captureLayoutTemplate,
    body: { entryId: "ent_1", key: "caught", name: "Caught" },
    status: 201,
  },
  {
    operation: operations.updateLayoutTemplate,
    params: { id: "lt_story" },
    body: { name: "Story" },
  },
  { operation: operations.listNewsletterSubscribers },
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
  { operation: operations.listEntries },
  { operation: operations.listRedirects },
  { operation: operations.getRedirect, params: { id: "red_2" } },
  {
    operation: operations.createRedirect,
    body: { sourcePath: "/a", target: "/b" },
    status: 201,
  },
  {
    operation: operations.createRedirect,
    body: { sourcePath: "/old-page", target: "/b" },
    status: 409,
  },
  {
    operation: operations.updateRedirect,
    params: { id: "red_4" },
    body: { enabled: true },
  },
  { operation: operations.listNotFoundUrls },
  { operation: operations.dismissNotFoundUrl, params: { id: "nfp_2" } },
  { operation: operations.restoreNotFoundUrl, params: { id: "nfp_3" } },
  {
    operation: operations.redirectNotFoundUrl,
    params: { id: "nfp_1" },
    body: { target: "/shop" },
    status: 201,
  },
  { operation: operations.listLinkChecks },
  { operation: operations.startLinkCheck, status: 202 },
  { operation: operations.getLinkCheck, params: { id: "lcr_1" } },
  { operation: operations.listLinkCheckResults, params: { id: "lcr_1" } },
  { operation: operations.listShortLinks },
  { operation: operations.getShortLink, params: { id: "shl_1" } },
  { operation: operations.listShortLinkClicks, params: { id: "shl_1" } },
  {
    operation: operations.createShortLink,
    body: { targetType: "URL", targetUrl: "/sale", key: "sale" },
    status: 201,
  },
  {
    operation: operations.createShortLink,
    body: { targetType: "URL", targetUrl: "/sale", key: "spring" },
    status: 409,
  },
  {
    operation: operations.updateShortLink,
    params: { id: "shl_4" },
    body: { enabled: true },
  },
  {
    operation: operations.getTranslationCoverage,
    query: { entityType: "coupon", locale: "en" },
  },
  {
    operation: operations.getTranslationCoverage,
    query: { entityType: "nothing", locale: "en" },
    status: 404,
  },
  {
    operation: operations.getTranslatableFields,
    params: { entityType: "specKey", id: "spk_1" },
  },
  {
    operation: operations.saveTranslations,
    params: { entityType: "coupon", id: "cpn_81A" },
    body: { locale: "en", values: { description: "Ten per cent off" } },
  },
  { operation: operations.listTranslationReviews },
  { operation: operations.getTranslationReview, params: { id: "ent_21" } },
  { operation: operations.rejectTranslationReview, params: { id: "ent_21" } },
  { operation: operations.approveTranslationReview, params: { id: "ent_21" } },
  { operation: operations.listGlossaryTerms },
  {
    operation: operations.createGlossaryTerm,
    body: { term: "denim", targets: { fa: "دنیم" } },
    status: 201,
  },
  { operation: operations.createGlossaryTerm, body: { term: "merino" }, status: 409 },
  {
    operation: operations.updateGlossaryTerm,
    params: { id: "gls_1" },
    body: { targets: {} },
  },
  {
    operation: operations.importGlossaryTerms,
    body: { rows: [{ term: "merino", targets: { fa: "مرینوس" } }, { term: "suede" }] },
  },
  { operation: operations.listTranslationMemory },
  { operation: operations.getTranslationMemorySavings },
  {
    operation: operations.estimateBulkTranslation,
    body: { entryIds: ["ent_1", "ent_2"], force: false },
  },
  {
    operation: operations.startBulkTranslation,
    body: { entryIds: ["ent_1"], force: false },
    status: 202,
  },
  {
    operation: operations.startBulkTranslation,
    body: { entryIds: ["ent_1"], force: false, quotedCostMinor: 1 },
    status: 409,
  },
  { operation: operations.getBulkTranslation, params: { id: "blk_1" } },
  { operation: operations.listMedia },
  { operation: operations.uploadMedia, status: 201 },
  { operation: operations.listMediaFolders },
  { operation: operations.listOrphanMedia },
  { operation: operations.getMedia, params: { id: "med_2" } },
  { operation: operations.listMediaUsages, params: { id: "med_1" } },
  {
    operation: operations.updateMediaMetadata,
    params: { id: "med_3" },
    body: { altText: { en: "A blue mug" }, folder: null },
  },
  {
    operation: operations.setMediaFocalPoint,
    params: { id: "med_1" },
    body: { focalPoint: { x: 0.5, y: 0.25 } },
  },
  {
    operation: operations.setMediaPoster,
    params: { id: "med_2" },
    body: { posterAssetId: "med_1" },
  },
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
  { operation: operations.listContentTypes, query: { kind: "BLOCK" } },
  { operation: operations.getContentType, params: { id: "cty_1" } },
  { operation: operations.getContentType, params: { id: "nope" }, status: 404 },
  {
    operation: operations.createContentType,
    body: { key: "event", name: "Event", kind: "COLLECTION" },
    status: 201,
  },
  {
    operation: operations.createContentType,
    body: { key: "product", name: "Product", kind: "COLLECTION" },
    status: 409,
  },
  {
    operation: operations.updateContentType,
    params: { id: "cty_1" },
    body: { config: { layout: { enabled: false } } },
  },
  {
    operation: operations.attachContentTypeField,
    params: { id: "cty_1" },
    body: { fieldId: "cfd_4", required: true },
  },
  {
    operation: operations.attachContentTypeField,
    params: { id: "cty_1" },
    body: { fieldId: "cfd_1" },
    status: 409,
  },
  {
    operation: operations.reorderContentTypeFields,
    params: { id: "cty_1" },
    body: { fieldIds: ["cfd_2", "cfd_1", "cfd_3", "cfd_5", "cfd_4"] },
  },
  {
    operation: operations.detachContentTypeField,
    params: { id: "cty_1", fieldId: "cfd_4" },
  },
  { operation: operations.getContentTypeSaleRules, params: { key: "product" } },
  {
    operation: operations.previewContentTypeSaleRules,
    params: { key: "product" },
    body: { values: { max_per_order: 5 } },
  },
  {
    operation: operations.setContentTypeSaleRules,
    params: { key: "product" },
    body: { values: { max_per_order: 5 }, updatedAt: "2026-08-18T12:00:00.000Z" },
  },
  {
    operation: operations.setContentTypeSaleRules,
    params: { key: "product" },
    body: { enabled: false, updatedAt: "2026-08-18T12:00:00.000Z" },
    status: 409,
  },
  { operation: operations.listContentFields, query: { includeInactive: "true" } },
  { operation: operations.getContentField, params: { id: "cfd_3" } },
  {
    operation: operations.createContentField,
    body: { key: "size", label: "Size", type: "TEXT" },
    status: 201,
  },
  {
    operation: operations.updateContentField,
    params: { id: "cfd_3" },
    body: { key: "color" },
    status: 409,
  },
  {
    operation: operations.updateContentField,
    params: { id: "cfd_3" },
    body: { key: "color", force: true },
  },
  { operation: operations.deactivateContentField, params: { id: "cfd_5" } },
  { operation: operations.deleteContentField, params: { id: "cfd_1" }, status: 409 },
  { operation: operations.listFieldSets, query: { q: "address" } },
  { operation: operations.getFieldSet, params: { id: "fst_1" } },
  {
    operation: operations.createFieldSet,
    body: { key: "contact", name: "Contact" },
    status: 201,
  },
  {
    operation: operations.updateFieldSet,
    params: { id: "fst_1" },
    body: { members: [] },
    status: 409,
  },
  { operation: operations.updateFieldSet, params: { id: "fst_1" }, body: { name: "Addresses" } },
  { operation: operations.deleteFieldSet, params: { id: "fst_1" }, status: 409 },
  { operation: operations.listTaxonomies },
  { operation: operations.listSpecForms },
  { operation: operations.getContentTypeFieldMetadata, params: { key: "article" } },
  { operation: operations.getContentTypeFieldMetadata, params: { key: "nope" }, status: 404 },
  { operation: operations.getTaxonomy, params: { id: "txn_1" } },
  { operation: operations.listEntries, query: { deleted: "only" } },
  { operation: operations.getEntry, params: spring },
  { operation: operations.getEntry, params: { id: "nope" }, status: 404 },
  { operation: operations.listEntryVersions, params: spring },
  { operation: operations.getEntryVersion, params: { ...spring, versionId: "ent_1_v1" } },
  { operation: operations.getEntryInheritance, params: { id: "ent_2" } },
  { operation: operations.listIncomingEntryReferences, params: spring },
  { operation: operations.deleteEntry, params: spring, status: 409 },
  { operation: operations.updateEntry, params: spring, body: { title: "Spring" } },
  {
    operation: operations.updateEntry,
    params: spring,
    body: { slug: "summer-plans" },
    status: 409,
  },
  {
    operation: operations.createEntry,
    body: { contentTypeId: "cty_5", title: "New", slug: "new", data: { summary: "It is new." } },
    status: 201,
  },
  {
    operation: operations.createEntry,
    body: { contentTypeId: "cty_5", title: "New", slug: "summer-plans", locale: "en", data: {} },
    status: 409,
  },
  { operation: operations.unpublishEntry, params: spring },
  { operation: operations.publishEntry, params: spring },
  { operation: operations.scheduleEntry, params: spring, body: { publishAt: null } },
  {
    operation: operations.scheduleEntry,
    params: spring,
    body: { publishAt: "2020-01-01T00:00:00.000Z" },
    status: 400,
  },
  { operation: operations.pinEntry, params: spring, body: { order: 1 } },
  { operation: operations.unpinEntry, params: spring },
  { operation: operations.setEntryParent, params: { id: "ent_2" }, body: { parentId: "ent_1" } },
  { operation: operations.setEntryParent, params: { id: "ent_2" }, body: {}, status: 400 },
  { operation: operations.duplicateEntry, params: spring, body: { count: 2 }, status: 201 },
  { operation: operations.mintEntryPreviewToken, params: spring, status: 201 },
  { operation: operations.revokeEntryPreviewTokens, params: spring },
  { operation: operations.restoreEntry, params: { id: "ent_31" } },
  { operation: operations.listEntryRows, params: spring },
  { operation: operations.addEntryRow, params: spring, body: { shape: "8-4" }, status: 201 },
  {
    operation: operations.updateEntryRow,
    params: { ...spring, rowId: "row_2" },
    body: { shape: "4-8" },
  },
  {
    operation: operations.updateEntryRow,
    params: { ...spring, rowId: "row_2" },
    body: { shape: "12" },
    status: 400,
  },
  {
    operation: operations.reorderEntryRows,
    params: spring,
    body: { rowIds: ["row_2", "row_1"], expectedVersion: "old" },
    status: 409,
  },
  {
    operation: operations.reorderEntryRows,
    params: { id: "ent_2" },
    body: { rowIds: ["row_9"], expectedVersion: "2026-06-10T09:00:00.000Z" },
  },
  {
    operation: operations.arrangeEntryLayout,
    params: { id: "ent_4" },
    body: { columns: [], expectedVersion: "2026-06-10T09:00:00.000Z" },
  },
  {
    operation: operations.copyEntryRow,
    params: { id: "ent_4" },
    body: { sourceRowId: "row_1", version: "old" },
    status: 409,
  },
  {
    operation: operations.copyEntryRow,
    params: { id: "ent_3" },
    body: { sourceRowId: "row_1", version: "2026-06-10T09:00:00.000Z" },
    status: 201,
  },
  {
    operation: operations.addEntryBlock,
    params: spring,
    body: { blockTypeId: "cty_6", data: { heading: "Hello" } },
  },
  {
    operation: operations.updateEntryBlock,
    params: { ...spring, blockId: "blk_1" },
    body: { data: { heading: "Hello again" } },
  },
  { operation: operations.removeEntryBlock, params: { ...spring, blockId: "blk_3" } },
  { operation: operations.listLayoutTemplates },
  {
    operation: operations.applyEntryLayoutTemplate,
    params: spring,
    body: { templateId: "ltp_1", mode: "append" },
  },
  { operation: operations.listMembershipPlanEntitlements },
  { operation: operations.getEntrySpecs, params: spring },
  { operation: operations.getEntrySpecs, params: { id: "ent_21" } },
  { operation: operations.setEntrySpecs, params: spring, body: { values: { spk_1: "Wool" } } },
  { operation: operations.listEntryPrices, params: spring },
  {
    operation: operations.setEntryPrice,
    params: spring,
    body: { currencyCode: "USD", amountMinor: 5500 },
  },
  { operation: operations.listPriceLists },
  { operation: operations.getEntryTranslationGroup, params: spring },
  { operation: operations.getEntryTranslationCoverage, params: spring },
  { operation: operations.getEntryTranslationCoverage, params: { id: "ent_2" } },
  {
    operation: operations.createEntryTranslation,
    params: { id: "ent_2" },
    body: { locale: "fa", mode: "clone" },
    status: 201,
  },
  {
    operation: operations.createEntryTranslation,
    params: { id: "ent_2" },
    body: { locale: "fa" },
    status: 409,
  },
  { operation: operations.unlinkEntryTranslation, params: { id: "ent_3" } },
  {
    operation: operations.linkEntryTranslation,
    params: spring,
    body: { targetEntryId: "ent_3" },
  },
  {
    operation: operations.linkEntryTranslation,
    params: spring,
    body: { targetEntryId: "ent_23" },
    status: 400,
  },
  {
    operation: operations.translateEntry,
    params: spring,
    body: { targetLocales: ["fa"], force: true },
    status: 202,
  },
  { operation: operations.listBulkActions, params: { resource: "entries" } },
  {
    operation: operations.runBulkAction,
    params: { resource: "entries" },
    body: { action: "delete", ids: ["ent_1", "ent_22", "nope"] },
  },
];

test("every answer has the shape the contract gives it", () => {
  // One memory through all of them, as a page has.
  const answer = createScreenFixtures();
  // All of them at once: a list with three mistakes in it takes one run to mend.
  const wrong = EXCHANGES.flatMap(({ operation, params = {}, body, query, status = 200 }) => {
    const path = fillPath(operation.path, params);
    const given = answer({ method: operation.method, path, body, query }, "en");
    if (!given) return [`${operation.id}: nothing answers it`];
    if (given.status !== status) return [`${operation.id}: ${given.status}, not ${status}`];
    return answerOffences("quarkino", operation.method, operation.path, status, given.body).map(
      (offence) => `${operation.id}: ${offence}`,
    );
  });
  assert.deepEqual(wrong, []);
});

// A 204 has no shape for the test above to hold it to: only that it says nothing.
test("what is deleted is answered with nothing, and is gone", () => {
  const answer = createScreenFixtures();
  for (const [operation, params] of [
    [operations.deleteDivision, { id: "div_4" }],
    [operations.deleteSetting, { key: "loyalty_season" }],
    [operations.deleteUploadPolicy, { id: "upl_3" }],
    [operations.deleteTaxonomyTerm, { id: "tax_cat", termId: "term_pots" }],
    [operations.deleteTaxonomy, { id: "tax_old" }],
    [operations.deleteMenuItem, { id: "menu_main", itemId: "mi_sale" }],
    [operations.deleteMenu, { id: "menu_footer" }],
    [operations.deleteMedia, { id: "med_3" }],
    [operations.deleteGlossaryTerm, { id: "gls_2" }],
    [operations.deleteRedirect, { id: "red_1" }],
    [operations.deleteShortLink, { id: "shl_2" }],
    [operations.deleteContentField, { id: "cfd_6" }],
    [operations.deleteFieldSet, { id: "fst_2" }],
    [operations.removeEntryRow, { id: "ent_2", rowId: "row_9" }],
    [operations.deleteEntryPrice, { id: "ent_1", priceId: "prc_1" }],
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
  assert.equal(createScreenFixtures()({ method: "GET", path: "/admin/no-such-page" }, "en"), null);
});
