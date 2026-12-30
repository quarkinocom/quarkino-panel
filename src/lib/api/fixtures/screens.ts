/**
 * The screens' own answers, for a panel with no backend behind it.
 *
 * Each screen adds a file beside this one and a line to the list below. Every
 * body is typed by the contract, and `tests/contract/screen-fixtures.test.ts`
 * holds what is really sent against it. In the browser a write is remembered until
 * the page reloads, so a form can be filled in and its result seen. The panel's
 * server answers through `fixtureFetch`, and remembers nothing: it is one process
 * for every page, and two runs against it must read the same.
 */
import type { RawResponse, RequestSpec } from "../transport.ts";
import type { FixtureAnswer } from "./screen-answers.ts";
import { inLanguage } from "./core-words.ts";
import { withFigures } from "./list-figures.ts";
import { accountAnswers } from "./screen-account.ts";
import { contentTypeAnswers } from "./screen-content-types.ts";
import { broadcastAnswers } from "./screen-broadcasts.ts";
import { campaignAnswers } from "./screen-campaigns.ts";
import { collectionAnswers } from "./screen-collections.ts";
import { couponAnswers, rulebookAnswers } from "./screen-coupons.ts";
import { taxAnswers } from "./screen-tax.ts";
import { currencyAnswers } from "./screen-currencies.ts";
import { customerGroupAnswers } from "./screen-customer-groups.ts";
import { dashboardAnswers } from "./screen-dashboard.ts";
import { divisionAnswers } from "./screen-divisions.ts";
import { documentAnswers } from "./screen-documents.ts";
import { entryAnswers } from "./screen-entries.ts";
import { featureAnswers } from "./screen-features.ts";
import { instanceAnswers } from "./screen-instance.ts";
import { linkAnswers } from "./screen-links.ts";
import { mediaAnswers } from "./screen-media.ts";
import { settingAnswers } from "./screen-settings.ts";
import { translationAnswers } from "./screen-translation.ts";
import { uploadPolicyAnswers } from "./screen-upload-policies.ts";
import { newsletterAnswers } from "./screen-newsletter.ts";
import { orderWorkflowAnswers } from "./screen-order-workflow.ts";
import { orderAnswers } from "./screen-orders.ts";
import { membershipPlanAnswers } from "./screen-membership-plans.ts";
import { organizationAnswers } from "./screen-organizations.ts";
import { paymentMethodAnswers } from "./screen-payment-methods.ts";
import { platformAnswers } from "./screen-platform.ts";
import { profileFieldAnswers } from "./screen-profile-fields.ts";
import { reportAnswers } from "./screen-reports.ts";
import { roleAnswers } from "./screen-roles.ts";
import { securityAnswers } from "./screen-security.ts";
import { ugcAnswers } from "./screen-ugc.ts";
import { specFormAnswers } from "./screen-spec-forms.ts";
import { notificationAnswers } from "./screen-notifications.ts";
import { languageAnswers } from "./screen-languages.ts";
import { messageAnswers } from "./screen-messages.ts";
import { userAnswers } from "./screen-users.ts";
import { helpdeskAnswers } from "./screen-helpdesk.ts";
import { helpdeskSettingsAnswers } from "./screen-helpdesk-settings.ts";
import { peopleAnswers } from "./screen-people.ts";
import { menuAnswers } from "./screen-menus.ts";
import { submissionAnswers } from "./screen-submissions.ts";
import { taxonomyAnswers } from "./screen-taxonomies.ts";
import { formAnswers } from "./screen-forms.ts";
import { layoutTemplateAnswers } from "./screen-layout-templates.ts";
import { inventoryAnswers } from "./screen-inventory.ts";
import { shippingAnswers } from "./screen-shipping.ts";
import { serviceClientAnswers } from "./screen-service-clients.ts";
import { realtimeAnswers } from "./screen-realtime.ts";
import { retentionAnswers } from "./screen-retention.ts";
import { caseAnswers } from "./screen-cases.ts";
import { claimAnswers } from "./screen-claims.ts";
import { webhookAnswers } from "./screen-webhooks.ts";
import { walletDepositAnswers } from "./screen-wallet-deposits.ts";
import { walletTopUpAnswers } from "./screen-wallet-top-ups.ts";
import { reservationAnswers } from "./screen-reservations.ts";
import { refundAttemptAnswers } from "./screen-refund-attempts.ts";
import { transactionAnswers } from "./screen-transactions.ts";
import { walletAnswers } from "./screen-wallets.ts";
import { exportDestinationAnswers } from "./screen-export-destinations.ts";
import { exportAnswers, jobStore } from "./screen-exports.ts";
import { auditAnswers } from "./screen-audit.ts";
import { importAnswers } from "./screen-imports.ts";
import { savedViewAnswers } from "./screen-saved-views.ts";
import { storageAnswers } from "./screen-storage.ts";

/** `/a/{id}` against `/a/x`, with the parameters it found, or `null`. */
function matched(pattern: string, path: string): Record<string, string> | null {
  const wanted = pattern.replace(/\/$/, "").split("/");
  const asked = path.replace(/\?.*$/, "").replace(/\/$/, "").split("/");
  if (wanted.length !== asked.length) return null;
  const params: Record<string, string> = {};
  for (const [index, part] of wanted.entries()) {
    const name = /^\{(.+)\}$/.exec(part)?.[1];
    if (name) params[name] = decodeURIComponent(asked[index]!);
    else if (part !== asked[index]) return null;
  }
  return params;
}

const everyAnswer = (transfers = jobStore()) => [
  ...currencyAnswers(),
  ...accountAnswers(),
  ...featureAnswers(),
  ...divisionAnswers(),
  ...settingAnswers(),
  ...instanceAnswers(),
  ...uploadPolicyAnswers(),
  ...documentAnswers(),
  ...linkAnswers(),
  ...contentTypeAnswers(),
  ...entryAnswers(),
  ...mediaAnswers(),
  ...translationAnswers(),
  ...roleAnswers(),
  // Before the users': it answers for the other kinds of record alone.
  ...platformAnswers(),
  ...userAnswers(),
  ...languageAnswers(),
  ...messageAnswers(),
  ...helpdeskAnswers(),
  ...helpdeskSettingsAnswers(),
  ...peopleAnswers(),
  ...securityAnswers(),
  ...serviceClientAnswers(),
  ...profileFieldAnswers(),
  ...organizationAnswers(),
  ...taxonomyAnswers(),
  ...menuAnswers(),
  ...submissionAnswers(),
  ...formAnswers(),
  ...layoutTemplateAnswers(),
  ...newsletterAnswers(),
  ...campaignAnswers(),
  ...broadcastAnswers(),
  ...ugcAnswers(),
  ...inventoryAnswers(),
  ...shippingAnswers(),
  ...specFormAnswers(),
  ...notificationAnswers(),
  ...orderAnswers(),
  ...orderWorkflowAnswers(),
  ...realtimeAnswers(),
  ...retentionAnswers(),
  ...storageAnswers(),
  ...caseAnswers(),
  ...webhookAnswers(),
  ...claimAnswers(),
  ...paymentMethodAnswers(),
  ...collectionAnswers(),
  // Before the plans' own stand-in for the groups, which it shadows.
  ...customerGroupAnswers(),
  ...couponAnswers(),
  ...rulebookAnswers(),
  ...taxAnswers(),
  ...membershipPlanAnswers(),
  ...dashboardAnswers(),
  ...reportAnswers(),
  ...walletDepositAnswers(),
  ...walletTopUpAnswers(),
  ...walletAnswers(),
  ...transactionAnswers(),
  ...refundAttemptAnswers(),
  ...reservationAnswers(),
  ...exportDestinationAnswers(),
  ...exportAnswers(transfers),
  ...auditAnswers(),
  ...importAnswers(transfers),
  ...savedViewAnswers(),
];

const OPERATIONS = everyAnswer().map(([operation]) => operation);

/** Whether a call is one of the screens', before anything is done about it. */
export const isScreenCall = ({ method, path }: Pick<RequestSpec, "method" | "path">): boolean =>
  OPERATIONS.some((one) => one.method === method && matched(one.path, path) !== null);

/** A panel's worth of answers with a memory of their own. */
export function createScreenFixtures(): (spec: RequestSpec, locale: string) => RawResponse | null {
  // `/terms/reorder` is a path of its own and not the term called "reorder", as it is to a server.
  const holes = ([{ path }]: FixtureAnswer) => path.split("{").length;
  const answers = everyAnswer().toSorted((a, b) => holes(a) - holes(b));
  return (spec, locale) => {
    for (const [operation, answer] of answers) {
      if (operation.method !== spec.method) continue;
      const params = matched(operation.path, spec.path);
      if (!params) continue;
      const body = (spec.body ?? {}) as Record<string, unknown>;
      // An address may carry a query of its own, as `fetch` would send it.
      const own = new URLSearchParams(spec.path.split("?")[1]);
      const query = { ...Object.fromEntries(own), ...spec.query };
      return inLanguage(withFigures(operation, { params, query, body, locale }, answer), locale);
    }
    return null;
  };
}

/** The browser's own, for as long as the page is open. */
export const answerScreens = createScreenFixtures();
