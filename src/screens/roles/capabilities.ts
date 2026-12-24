import type { Answer, Body } from "@/lib/api/shapes";
import type { Reading } from "@/lib/pages/binding";

export type Role = Answer<"getRole">["role"];
export type Grantable = Answer<"listGrantableCapabilities">["capabilities"][number];
export type Capabilities = Body<"setRoleCapabilities">["capabilities"];

/** How far a capability reaches. In the order a person reads them: from nothing up. */
export const SCOPES = ["none", "own", "org", "all"] as const;
export type Scope = (typeof SCOPES)[number];

/** How the contract writes each on the end of a capability. The bare name is the organisation. */
const SUFFIX = { own: "@own", org: "", all: "@all_orgs" } as const;

/** `content:manage@own` is `content:manage`, as far as their own rows. */
export function read(capability: string): { key: string; scope: Exclude<Scope, "none"> } {
  const [key = capability, reach] = capability.split("@");
  return { key, scope: reach === "own" ? "own" : reach === "all_orgs" ? "all" : "org" };
}

export const write = (key: string, scope: Exclude<Scope, "none">): string => key + SUFFIX[scope];

/** What a list of capabilities reaches, by capability. */
export const scopesOf = (capabilities: readonly string[]): ReadonlyMap<string, Scope> =>
  new Map(
    capabilities.map((capability) => {
      const { key, scope } = read(capability);
      return [key, scope];
    }),
  );

/**
 * The panel's own name for a capability. The backend sends none, and a module's
 * may be one the panel has never heard of: then its key is its name.
 */
const NAMED = new Set(
  (
    "content:manage media:manage forms:manage submissions:manage orders:manage order_reopen:manage " +
    "order_refund_resolve:manage tax_confirm:manage wallet_adjust:manage payments:review " +
    "coupon_release:manage translation_review:manage coupon_publish:manage order_desk:manage " +
    "inventory_cost:manage costing_policy:manage stocktake:manage stocktake_review:manage " +
    "claims:manage subscriptions:manage order_discounts:manage order_payments:manage " +
    "order_unpublished:manage shipping:manage coupons:manage newsletter:manage menus:manage " +
    "taxonomy:manage specs:manage users:manage organizations:manage memberships:manage " +
    "settings:manage notifications:manage cases:manage ugc:manage impersonation:manage " +
    "impersonation_readonly:manage features:manage audit:read personal_data:export " +
    "supervision:read history:search users:read wallet_deposits:view newsletter:view " +
    "service_clients:manage realtime:view broadcasts:manage webhooks:manage users:merge " +
    "content:read content:author media:read media:author notifications:author order_desk:author " +
    "inventory_config:manage orders:author cases:author orders:report content:report " +
    "subscriptions:report instance:manage locales:manage media:private_link " +
    "second_factor_reset:manage storage:configure storage:migrate storage:status"
  ).split(" "),
);

export const nameOf = (key: string, { words }: Reading): string =>
  NAMED.has(key) ? words(`cap.${key.replace(":", "-")}`) : key;
