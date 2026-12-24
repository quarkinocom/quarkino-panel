import type { Words } from "@/lib/pages/binding";

/**
 * Resources core files under a key and sends without a label in any language:
 * its label is then the key itself. The panel names the ones it knows, and
 * leaves the label alone wherever core sends a real one.
 */
const NAMED = new Set([
  "layout_templates",
  "links",
  "translation_review",
  "collections",
  "private_links",
  "submissions.personal",
  "orders.reopen",
  "orders.refund_resolve",
  "payments",
  "order_desk",
  "order_desk.discounts",
  "order_desk.payments",
  "order_desk.unpublished",
  "coupons.release",
  "coupons.publish",
  "inventory",
  "inventory_cost",
  "stocktake",
  "claims",
  "membership_plans",
  "subscriptions",
  "users.tax_confirm",
  "users.second_factor",
  "users.wallet_adjust",
  "wallet_deposits",
  "user_merges",
  "users.personal",
  "profile_fields",
  "organizations",
  "memberships",
  "impersonation.readonly",
  "supervision",
  "history",
  "divisions",
  "export_destinations",
  "storage",
  "terms_documents",
  "wallet_top_up_products",
  "service_clients",
  "webhooks",
  "realtime",
  "broadcasts",
]);

export const resourceName = (key: string, label: string, words: Words): string =>
  label === key && NAMED.has(key) ? words(`resource.${key.replaceAll(".", "-")}`) : label;
