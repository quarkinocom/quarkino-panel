import { listFeatures } from "@/lib/api/generated/quarkino-operations";
import type { Answer, Row } from "@/lib/api/shapes";
import { perAnswer } from "@/lib/pages/per-answer";

export type Feature = Row<"listFeatures", "features"> & {
  /** The dependents that are on: while there is one, the server keeps this on. */
  inUseBy: readonly string[];
};

/** Every feature there is, in the one answer the operation has. */
export const everyFeature = {
  operation: listFeatures,
  pick: perAnswer(({ features }: Answer<"listFeatures">): readonly Feature[] => {
    const on = new Set(features.filter(({ enabled }) => enabled).map(({ key }) => key));
    return features.map((feature) => ({
      ...feature,
      inUseBy: (feature.dependents ?? []).filter((key) => on.has(key)),
    }));
  }),
};

/** The features the panel names in both languages; any other keeps the server's text. */
const NAMED: ReadonlySet<string> = new Set([
  "admin_search",
  "albums",
  "auth",
  "bulk_actions",
  "cart",
  "cases",
  "catalog",
  "chat_notifications",
  "checkout",
  "comments",
  "content",
  "content_automation",
  "coupons",
  "dashboard_widgets",
  "forms",
  "image_description",
  "media",
  "menus",
  "newsletter",
  "notifications",
  "payments",
  "public_profiles",
  "realtime",
  "reviews",
  "saved_views",
  "scheduled_exports",
  "search",
  "settings",
  "shipping",
  "sms_notifications",
  "specs",
  "two_factor",
  "users",
  "wallet",
  "web_push_notifications",
  "webhooks",
]);

const GROUPS: ReadonlySet<string> = new Set([
  "commerce",
  "content",
  "core",
  "engagement",
  "notifications",
  "payments",
  "platform",
  "security",
  "wallet",
]);

type Words = (key: string) => string;

/** A feature's name, in the operator's language where the panel knows it. */
export const labelOf = (key: string, fallback: string | undefined, words: Words) =>
  NAMED.has(key) ? words(`feature.${key}.label`) : (fallback ?? key);

/** What a feature does, in the operator's language where the panel knows it. */
export const descriptionOf = (key: string, fallback: string | null | undefined, words: Words) =>
  NAMED.has(key) ? words(`feature.${key}.description`) : (fallback ?? undefined);

/** A feature group's name; an unknown group keeps its code. */
export const groupOf = (group: string, words: Words) =>
  GROUPS.has(group) ? words(`group.${group}`) : group;
