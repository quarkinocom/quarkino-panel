import type { Words } from "@/lib/pages/binding";

/**
 * The five roles core seeds, in the words it seeds them with. Core keeps one
 * name per role, in English, and an operator may rename a system role: the
 * panel says a seeded role in the operator's language only while it still has
 * the seeded words, so a rename is never put back.
 */
const SEEDED: Readonly<Record<string, { name: string; description: string }>> = {
  developer: {
    name: "Developer",
    description:
      "The install/owner tier: everything, including the root settings a super-admin cannot reach.",
  },
  super_admin: {
    name: "Super admin",
    description: "Every administrative capability except the developer-only tier.",
  },
  editor: { name: "Editor", description: "Content, media, forms, menus, taxonomy and specs." },
  fulfillment: {
    name: "Fulfillment",
    description: "Orders, the order desk, shipping and coupons.",
  },
  support: {
    name: "Support",
    description: "Leads, newsletter, user cases and community moderation.",
  },
};

interface Named {
  key: string;
  name: string;
  description?: string | null;
}

/** A role's name as the operator reads it. Needs `system-roles.*` in the screen's words. */
export function roleName({ key, name }: Named, words: Words): string {
  return SEEDED[key]?.name === name ? words(`system-roles.${key}.name`) : name;
}

/** A role's description as the operator reads it, on the same terms as its name. */
export function roleDescription({ key, description }: Named, words: Words): string | null {
  if (!description) return description ?? null;
  return SEEDED[key]?.description === description
    ? words(`system-roles.${key}.description`)
    : description;
}

/** A role known only by its key: a seeded role by its name, any other by its key. */
export const roleKeyName = (key: string, words: Words): string =>
  key in SEEDED ? words(`system-roles.${key}.name`) : key;
