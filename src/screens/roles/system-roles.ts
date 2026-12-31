import type { Words } from "@/lib/pages/binding";

/** The roles core seeds, by key, with the English name it stores for each. */
const SEEDED: Readonly<Record<string, string>> = {
  developer: "Developer",
  super_admin: "Super admin",
  editor: "Editor",
  fulfillment: "Fulfillment",
  support: "Support",
  support_agent: "Support agent",
  support_lead: "Support lead",
};

/** A role's name in the reader's language, or the one an operator gave it. */
export const roleName = ({ label, name }: { label?: string; name: string }): string =>
  label || name;

/** A role known only by its key: a seeded role by its name, any other by its key. */
export const roleKeyName = (key: string, words: Words): string =>
  Object.hasOwn(SEEDED, key) ? words(`system-roles.${key}`) : key;

/**
 * For an answer that has a role's stored name and no `label`, as that of the roles
 * an organisation may give: a seeded role nobody renamed, in the screen's words.
 */
export const storedRoleName = ({ key, name }: { key: string; name: string }, words: Words) =>
  Object.hasOwn(SEEDED, key) && SEEDED[key] === name ? roleKeyName(key, words) : name;
