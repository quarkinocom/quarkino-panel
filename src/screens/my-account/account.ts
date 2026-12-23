import type { Answer } from "@/lib/api/shapes";
import type { Chip, Reading } from "@/lib/pages/binding";

export type Account = NonNullable<Answer<"getAdminAccount">["admin"]>;

export const fullName = (account: Account) =>
  [account.firstName, account.lastName].filter(Boolean).join(" ");

/** The roles every installation has, which the panel names; a role an operator made keeps its key. */
const SYSTEM_ROLES: ReadonlySet<string> = new Set([
  "developer",
  "super_admin",
  "editor",
  "fulfillment",
  "support",
]);

/** Each of the account's roles, by the name the panel gives it. */
export const roleNames = (account: Account, { words }: Reading): string[] =>
  (account.roles ?? []).map((role) => (SYSTEM_ROLES.has(role) ? words(`role.${role}`) : role));

/** Who the page is about, in one line: the name and the address they sign in with. */
export function identityOf(account: Account, { words }: Reading): string {
  const name = fullName(account);
  const email = account.email ?? "";
  return name && email ? words("name-and-email", { name, email }) : name || email;
}

/**
 * The marks beside the page's name: each role, and whether the authenticator
 * app is on. The account says no more than that about a second step: a passkey
 * is counted on the security tab, which reads it from its own operation.
 */
export function marksOf(account: Account, reading: Reading): Chip[] {
  const roles = roleNames(account, reading).map((label): Chip => ({ label, tone: "info" }));
  const app = account.twoFactor;
  return app
    ? [
        ...roles,
        app.enabled
          ? { label: reading.words("app-mark.on"), tone: "success" }
          : { label: reading.words("app-mark.off"), tone: "neutral" },
      ]
    : roles;
}
