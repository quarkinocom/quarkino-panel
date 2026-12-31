import type { Words } from "@/lib/pages/binding";

/** The roles core seeds, by key. */
const SEEDED = new Set([
  "developer",
  "super_admin",
  "editor",
  "fulfillment",
  "support",
  "support_agent",
  "support_lead",
]);

/** A role's name in the reader's language, or the one an operator gave it. */
export const roleName = ({ label, name }: { label?: string; name: string }): string =>
  label || name;

/** A role known only by its key: a seeded role by its name, any other by its key. */
export const roleKeyName = (key: string, words: Words): string =>
  SEEDED.has(key) ? words(`system-roles.${key}`) : key;
