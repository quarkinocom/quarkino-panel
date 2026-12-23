/**
 * The words for what the audit log records: who did what, to what.
 *
 * An audit action is `<subject>.<verb>`, its target `<type>:<id>`, and none of
 * it is for reading. The panel has a word for each verb it knows (written in
 * two tenses and a few synonyms over the years, so they are folded to one) and
 * for each type of record, under `screens.audit.words.activity`. Anything it
 * has no word for reads as a change to a record: a key is never shown.
 */

const SYNONYMS: Readonly<Record<string, string>> = {
  created: "create",
  add: "create",
  added: "create",
  updated: "update",
  edited: "update",
  change: "update",
  // A change to one part of a record reads as a change to the record.
  capabilities_change: "update",
  member_added: "update",
  member_removed: "update",
  settings_change: "update",
  deleted: "delete",
  force_deleted: "delete",
  restored: "restore",
  published: "publish",
  status_changed: "status_change",
  enabled: "enable",
  activate: "enable",
  disabled: "disable",
  deactivate: "disable",
  applied: "apply",
  moderated: "moderate",
  revoked: "revoke",
  removed: "remove",
  approved: "approve",
  rejected: "reject",
  cancelled: "cancel",
  completed: "complete",
  confirmed: "confirm",
  opened: "open",
  uploaded: "upload",
  downloaded: "download",
  sent: "send",
  assigned: "assign",
  tested: "test",
  started: "start",
  reported: "report",
};

/** The verbs that have a sentence and a name. */
const VERBS: ReadonlySet<string> = new Set([
  "apply",
  "approve",
  "assign",
  "cancel",
  "complete",
  "confirm",
  "create",
  "delete",
  "disable",
  "download",
  "enable",
  "import",
  "moderate",
  "open",
  "publish",
  "reject",
  "remove",
  "reorder",
  "report",
  "restore",
  "revoke",
  "send",
  "start",
  "status_change",
  "test",
  "trash",
  "update",
  "upload",
  "write",
]);

/** The record types that have a word. */
const TYPES: ReadonlySet<string> = new Set([
  "asset",
  "automation_provider",
  "broadcast",
  "bulk_export",
  "bulk_translation_run",
  "campaign",
  "case",
  "case_document",
  "chat_bot_update",
  "claim",
  "claim_reason",
  "collection",
  "content_field",
  "content_type",
  "coupon",
  "coupon_rulebook",
  "currency",
  "customer_group",
  "customer_tax_profile",
  "division",
  "entry",
  "entry_spec",
  "exchange_rate",
  "export_destination",
  "export_schedule",
  "feature",
  "field_set",
  "form",
  "form_field",
  "form_submission",
  "glossary_term",
  "history",
  "ip_block",
  "label",
  "legal_document",
  "link_check_run",
  "membership_plan",
  "membership_plan_category",
  "menu",
  "menu_item",
  "not_found_path",
  "notification_channel",
  "notification_event",
  "notification_reminder",
  "order",
  "organization",
  "payment_method",
  "payment_transaction",
  "price_list",
  "product_option_media",
  "product_unit",
  "public_profile",
  "queue",
  "recipe",
  "recipe_application",
  "redirect",
  "refund_attempt",
  "remark",
  "report",
  "retention",
  "role",
  "service_client",
  "setting",
  "shipping",
  "short_link",
  "spec_form",
  "spec_group",
  "spec_key",
  "stock_reason",
  "stocktake",
  "storage",
  "storage_location",
  "storage_migration",
  "submission",
  "subscription",
  "tax_class",
  "tax_rate",
  "tax_zone",
  "taxonomy",
  "term",
  "terms_document",
  "timeline_node",
  "transfer",
  "transfer_job",
  "translation",
  "ugc_post",
  "upload_policy",
  "user",
  "wallet",
  "wallet_top_up_product",
  "webhook_subscription",
]);

/** The verb an action ends in, folded to the one the messages keep; null when there is no word for it. */
export function verbOf(action: string): string | null {
  const last = action.split(".").at(-1) ?? "";
  const verb = SYNONYMS[last] ?? last;
  return VERBS.has(verb) ? verb : null;
}

/** Every record type the panel has a word for. */
export const knownTypes = (): readonly string[] => [...TYPES];

/** A record type the panel has a word for, or null. */
export const knownType = (type: string | null | undefined): string | null =>
  type && TYPES.has(type) ? type : null;

/** `type:id`, or a bare type for an act on something with no id of its own. */
export function targetOf(target: string): { type: string; id: string | null } {
  const at = target.indexOf(":");
  return at < 0
    ? { type: target, id: null }
    : { type: target.slice(0, at), id: target.slice(at + 1) || null };
}

/** With no target, the action's own subject says what it was done to. */
export const subjectOf = (action: string): string => action.split(".")[0] ?? "";
