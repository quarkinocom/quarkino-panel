/**
 * Which backend this panel talks to. **The fork's choice, in the fork's own
 * directory.**
 *
 * This file exists because each spike had to work out for itself that
 * the base ships `QueryProvider` and no `ApiProvider`, that `useApi()`
 * throws a deliberately good error saying "a fork chooses one", and that
 * nothing anywhere says *where* the choosing goes. Then each of them put it in
 * `src/lib/` and were failed by `scripts/check-api-boundary.mjs`, which
 * forbids naming an adapter outside `src/lib/api/` — so the base's own gate
 * refused a fork's required first step.
 *
 * The gate was right and the missing piece was this: one declared place, in
 * `src/config/` where a fork already knows to look, which the gate allows by
 * name. Everything above it still speaks `ListQuery` and `AppError` and still
 * cannot tell which backend answered.
 *
 * A fork edits three things here and nothing else:
 *
 *   1. `adapter` — `quarkinoAdapter`, or a fork's own.
 *   2. `fixtures` — its own paths, wrapped around the base's. Optional; the
 *      base's generic records answer everything until a fork has real screens.
 *   3. Nothing else. The base wires the rest.
 */
import { quarkinoAdapter } from "@/lib/api/adapters/quarkino";
import { quarkinoStillRunning } from "@/lib/api/adapters/quarkino-attempts";
import { quarkinoBranding } from "@/lib/api/adapters/quarkino-config";
import { quarkinoStepUp } from "@/lib/api/adapters/quarkino-step-up";
import type { ListAdapter } from "@/lib/api/adapter";
import type { SharedOperations } from "@/lib/navigation/NavigationProvider";
import type { StepUpFactory } from "@/lib/api/react/step-up";
import type { Transport } from "@/lib/api/transport";

/**
 * The base ships Quarkino's because a panel with no adapter does not start.
 * A fork on another backend replaces it here, the same way it replaces
 * `src/config/brand.ts`.
 */
export const adapter: ListAdapter = quarkinoAdapter;

/**
 * A fork's own fixture paths, wrapped around the base's.
 *
 * Each spike wrote the same twenty lines — intercept what this product knows,
 * delegate the rest — which is the definition of something that belongs in the
 * base. The base now composes it; a fork only supplies the wrapper.
 *
 * ```ts
 * export const extendFixtures: FixtureExtension = (base) => (spec, baseUrl) => {
 *   if (spec.path === "/admin/things" && spec.method === "GET") {
 *     return Promise.resolve({ ok: true, status: 200, body: { data: things } });
 *   }
 *   return base(spec, baseUrl);
 * };
 * ```
 */
export type FixtureExtension = (base: Transport) => Transport;

/**
 * The shell's own answers, the menu and the inbox, and then each screen's.
 * Imported when first asked for, so a build that talks to a backend does not
 * ship them.
 *
 * The screens answer for the ordinary scenario only: an empty list, a failure
 * and a partial one are the base's, which has them for every path.
 */
export const extendFixtures: FixtureExtension | undefined = (base) => async (spec, baseUrl) => {
  const [{ answerShell }, { answerScreens }] = await Promise.all([
    import("@/lib/api/fixtures/shell"),
    import("@/lib/api/fixtures/screens"),
  ]);
  const locale = document.documentElement.lang;
  const shell = answerShell(spec, locale);
  if (shell) return shell;
  const scenario = process.env.NEXT_PUBLIC_API_SCENARIO || "populated";
  const screen = scenario === "populated" ? answerScreens(spec, locale) : null;
  return screen ?? base(spec, baseUrl);
};

/**
 * Step-up re-authentication: how this backend asks for it and what answers it.
 * `null` where a backend has none; then such a refusal is an action's own error.
 */
export const stepUp: StepUpFactory | null = quarkinoStepUp;

/**
 * Whether a refusal says the same attempt is still running on the server. The
 * key it went under is kept, so pressing again asks about that attempt and does
 * not make a second one.
 */
export const stillRunning: (error: unknown) => boolean = quarkinoStillRunning;

/**
 * The backend's public configuration, as the payload `parseBranding` reads.
 * What an endpoint of its own shape needs translated is translated here.
 */
export const readBranding: (body: unknown) => unknown = quarkinoBranding;

/**
 * The operations this panel builds on although their contract is not promised,
 * by `operationId`. Anything experimental and not listed here is not offered.
 * Adding one says: a minor release of the backend may break this screen.
 */
export const experimentalOperations: readonly string[] = [
  // The audit log's own filters, and one entry with the organisation it is of.
  "listAuditActions",
  "getAuditLog",
  // A term by its name, whichever vocabulary it is in: nothing promised finds one.
  "listTerms",
  // The instance page: what the queues hold and what this app composed. The
  // backend has no promised way to see a stopped worker.
  "listSystemQueues",
  "listSystemQueueFailedJobs",
  "retrySystemQueueFailedJob",
  "listSystemExtensionPoints",
  // Privacy requests, and taking a sign-in provider off a person: the law and
  // support both ask for them, and nothing promised does either.
  "listPrivacyRequests",
  // Who holds a membership plan, and how their renewals went.
  "listMemberships",
  "unlinkUserIdentity",
  // The words written about a file, and the folders it can be in. Nothing
  // promised writes an alt text.
  "listMediaFolders",
  "updateMediaMetadata",
  // Asking the virus scanner again about a file it could not check.
  "rescanMedia",
  // Machine translation: the queue of what it wrote, what it costs before it is
  // bought, and what the memory saved. The words people write by hand and the
  // glossary are promised, and stand without these.
  "listTranslationReviews",
  "getTranslationReview",
  "approveTranslationReview",
  "rejectTranslationReview",
  "listTranslationMemory",
  "getTranslationMemorySavings",
  "estimateBulkTranslation",
  "startBulkTranslation",
  "getBulkTranslation",
  // How a draft may be sent, and for how much: any other method is refused.
  "listOrderDraftShippingOptions",
  // The whole of the service clients screen.
  "listServiceClients",
  "getServiceClient",
  "createServiceClient",
  "updateServiceClient",
  "issueServiceClientKey",
  "revokeServiceClientKey",
  // One newsletter address, and taking it off for whoever asked by phone or letter.
  "getNewsletterSubscriber",
  "unsubscribeNewsletterSubscriber",
  // The queue of case documents: the only read of them across cases.
  "listPendingCaseDocuments",
  // Broadcasts: a page that sends nothing and reads nothing is not one.
  "listBroadcasts",
  "getBroadcast",
  "createBroadcast",
  "updateBroadcast",
  "previewBroadcast",
  "sendBroadcast",
  "cancelBroadcast",
  "listBroadcastDeliveries",
  "deleteBroadcast",
  // Shows the message and sends nothing.
  "getBroadcastMessage",
  // Stock across every product is what the inventory page opens on, and nothing
  // promised lists it. The rest is the whole of its stocktakes.
  "listStock",
  "listStocktakes",
  "getStocktake",
  "listStocktakeLines",
  "openStocktake",
  "recordStocktakeCounts",
  "completeStocktake",
  "abandonStocktake",
  // The delivery log: nothing else says what was sent, or why it was not.
  "listNotificationDeliveries",
  "getNotificationDelivery",
  // The invoices of an order. The contract has no promised way to read one.
  "listFiscalDocuments",
  "getFiscalDocument",
  "downloadFiscalDocumentPdf",
  "renderFiscalDocument",
  // The live connections page: counts of what each process holds. It is all the
  // page is, and nothing promised reads it.
  "getRealtimeOverview",
  // The whole of the webhooks screen: where the instance posts its events, and what
  // was sent. Nothing promised does it.
  "listWebhookSubscriptions",
  "createWebhookSubscription",
  "listWebhookEvents",
  "getWebhookSubscription",
  "updateWebhookSubscription",
  "deleteWebhookSubscription",
  "listWebhookDeliveries",
  "resendWebhookDelivery",
  "rotateWebhookSecret",
  "sendTestWebhook",
  // The return reasons: the rules every return is raised under. The claims queue
  // reads them to filter by reason, and the reasons page is made of them.
  "listClaimReasonsForAdmin",
  "createClaimReason",
  "updateClaimReason",
  "deleteClaimReason",
  // The deposits screen: every wallet's top-ups, read-only. Nothing promised lists them.
  "listWalletDeposits",
  "countWalletDeposits",
  // The chat bots' page: a webhook told to a messenger, and what to do with what it posted.
  "listChatBotUpdates",
  "registerChatBotWebhook",
  "retryChatBotUpdate",
  "settleChatBotUpdate",
  "getWalletDeposit",
  // What shipping's registries hold: the product kinds, the time zones, the rule
  // types and the carrier providers. The rule builder and the carrier and window
  // forms read it, and fall back to what they had where it cannot be read.
  "getShippingDescriptors",
  // One method with what hangs on it and the fee after each rule, and one zone.
  "getShippingMethod",
  "getShippingZone",
  // One campaign, customer group or price list by its id: without them a link
  // to one past the list's first page cannot be opened.
  "getCampaign",
  "getCustomerGroup",
  "getPriceList",
  // A term of any vocabulary, for a picker.
  "listTerms",
  // An allowance used outside the shop, such as at a counter.
  "recordCustomerMembershipUsage",
  // The acting organisation's own people, for whom an operator of one shop has
  // no other page: the accounts are the instance's.
  "listPeople",
  "getPerson",
  // An organisation's teams, which the helpdesk's queues are kept by.
  "listDepartments",
  "getDepartment",
  "createDepartment",
  "updateDepartment",
  "deleteDepartment",
  "listDepartmentMembers",
  "addDepartmentMember",
  "updateDepartmentMember",
  "removeDepartmentMember",
  // The labels on one record, and renaming a label: nothing promised reads the
  // first or does the second.
  "listLabelsOnRecord",
  "updateLabel",
  // A step recorded by hand on an order's, a case's or an entry's timeline.
  "recordTimelineNode",
  // What each of the assistant's actions is called, beside how many of its
  // suggestions were kept. Without it the table shows bare keys.
  "listAssistActions",
  // Its suggestions on an entry's edit page, and what became of each.
  "runAssistAction",
  "acceptAssistAction",
  "discardAssistSuggestion",
  // The stock locations a transfer moves between: without the list, the move of
  // stock asks for raw location ids. It does not yet say what each one holds.
  "listStockLocations",
  "createStockLocation",
  "updateStockLocation",
  "listProductUnitLocations",
  "listProductUnitMovements",
  // Opening a return for a customer at the desk: the customer's own way is the
  // only promised one, and a phoned-in return has nowhere else to go.
  "raiseClaimAtDesk",
  // Deleting a tax zone no rate names: without it a zone made by mistake stays
  // in every zone list for good. The server refuses a named or default zone.
  "deleteTaxZone",
  // A class nothing names, and a rate made by mistake. The server refuses a class
  // in use with what uses it, and an order keeps the tax it was placed with.
  "deleteTaxClass",
  "deleteTaxRate",
  // The customers of the organisation an operator acts in: the tax check picks one
  // of them where the users themselves are the instance's.
  "listPeople",
  // Whether the signed-in account has a password: the account page says so beside
  // the roles. Nothing promised answers it.
  "getMyAccountSecurity",
  // What happens as it happens. Where it is off, the page goes on asking.
  "subscribeRealtimeSse",
  // The helpdesk: the module itself is experimental, so all of it is.
  "assignHelpdeskConversation",
  "bulkHelpdeskConversations",
  "claimHelpdeskConversation",
  "convertHelpdeskChatToTicket",
  "countHelpdeskConversations",
  "createHelpdeskBan",
  "createHelpdeskCannedReply",
  "createHelpdeskTicket",
  "createHelpdeskWidget",
  "deleteHelpdeskCannedReply",
  "editHelpdeskConversationNote",
  "endHelpdeskChat",
  "followHelpdeskConversation",
  "getHelpdeskConversation",
  "getHelpdeskConversationAttachmentLink",
  "getHelpdeskDepartmentSettings",
  "getHelpdeskMe",
  "getHelpdeskWidget",
  "liftHelpdeskBan",
  "listHelpdeskBans",
  "listHelpdeskCannedReplies",
  "listHelpdeskConversationMessages",
  "listHelpdeskConversations",
  "listHelpdeskOperators",
  "listHelpdeskTeams",
  "listHelpdeskWidgets",
  "markHelpdeskConversationSpam",
  "postHelpdeskConversationMessage",
  "postHelpdeskConversationPresence",
  "postHelpdeskConversationReceipt",
  "postHelpdeskConversationTyping",
  "postHelpdeskMeHeartbeat",
  "putHelpdeskDepartmentSettings",
  "putHelpdeskMeStatus",
  "putHelpdeskOperatorChatLimit",
  "redactHelpdeskConversationMessage",
  "reissueHelpdeskGuestLink",
  "releaseHelpdeskConversation",
  "revokeHelpdeskWidget",
  "rotateHelpdeskWidgetSecret",
  "transferHelpdeskChat",
  "unfollowHelpdeskConversation",
  "updateHelpdeskCannedReply",
  "updateHelpdeskConversation",
  "updateHelpdeskTicket",
  "updateHelpdeskWidget",
  "uploadHelpdeskConversationAttachment",
];

/**
 * Where the menu's `readOnly` is not the whole story, for an operator acting in
 * one organisation of several. The contract marks no single operation; the
 * backend's guide names these (`docs/admin-panel/screens.md`, "What every
 * organisation shares").
 */
export const sharedOperations: SharedOperations = {
  instance: [
    // Of shipping, only the gift packaging is an organisation's.
    "createShippingZone",
    "updateShippingZone",
    "deleteShippingZone",
    "createShippingMethod",
    "updateShippingMethod",
    "deleteShippingMethod",
    "createShippingRate",
    "updateShippingRate",
    "deleteShippingRate",
    "listShippingCarriers",
    "createShippingCarrier",
    "updateShippingCarrier",
    "deleteShippingCarrier",
    "setShippingMethodWindow",
    "deleteShippingMethodWindow",
    "addShippingMethodSlot",
    "updateShippingSlot",
    "deleteShippingSlot",
    // Of the links, only the short ones, and not the broken addresses.
    "createRedirect",
    "updateRedirect",
    "deleteRedirect",
    "listNotFoundUrls",
    "dismissNotFoundUrl",
    "restoreNotFoundUrl",
    "redirectNotFoundUrl",
    // The reasons stock moves for, and the ones a return is raised for.
    "createStockReason",
    "updateStockReason",
    "deleteStockReason",
    "createClaimReason",
    "updateClaimReason",
    "deleteClaimReason",
    // The question library behind the forms.
    "createFormField",
    "updateFormField",
    "deleteFormField",
    // A label is everybody's; putting one on a record is not.
    "createLabel",
    "updateLabel",
    "deleteLabel",
    "setLabelOperators",
    "listLabelOperators",
    // The assistant's model vendors, and what they cost.
    "listAutomationProviders",
    "createAutomationProvider",
    "updateAutomationProvider",
    "deleteAutomationProvider",
    "getSuggestionQuality",
    // Where notifications go through, and what was delivered.
    "listNotificationChannels",
    "listNotificationDeliveries",
    // A customer's tax details are the account's own, and the accounts are the instance's.
    "getCustomerTaxProfile",
    "setCustomerTaxProfile",
    "confirmCustomerVatId",
    // A new organisation.
    "createOrganization",
  ],
  own: [
    "applyLabelToRecord",
    "removeLabelFromRecord",
    "createRemark",
    "updateRemark",
    "deleteRemark",
    "createSavedView",
    "updateSavedView",
    "deleteSavedView",
    "makeSavedViewDefault",
    "requestExport",
    // Asked with a POST, and they change nothing.
    "previewContentTypeSaleRules",
    "previewNotificationTemplate",
    "simulateUploadPolicy",
    "validateVatId",
  ],
};
