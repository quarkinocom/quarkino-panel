import { listGrantableCapabilities } from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body } from "@/lib/api/shapes";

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

const REACH: Record<Scope, number> = { none: 0, own: 1, org: 2, all: 3 };

/** Whether somebody who holds `mine` holds each of these too, at least as far. */
export function holdsAll(mine: readonly string[] | undefined, wanted: readonly string[]): boolean {
  if (!mine) return true;
  if (mine.includes("*")) return true;
  const reach = scopesOf(mine);
  return wanted.every((capability) => {
    const { key, scope } = read(capability);
    return REACH[reach.get(key) ?? "none"] >= REACH[scope];
  });
}

/** Every capability there is, with what the server calls it. */
export const everyCapability = {
  operation: listGrantableCapabilities,
  pick: (answer: Answer<"listGrantableCapabilities">) => answer.capabilities,
};

/** One a module left behind is not on the server's list any more: its key is its name. */
export const nameIn = (listed: readonly Grantable[], key: string): string =>
  listed.find((one) => one.key === key)?.label ?? key;
