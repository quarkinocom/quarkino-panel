import { listOrganizations, listUsers } from "@/lib/api/generated/quarkino-operations";
import type { Row } from "@/lib/api/shapes";
import type { FieldBindings, Reading } from "@/lib/pages/binding";

type Person = Row<"listUsers", "users">;
type Organization = Row<"listOrganizations", "organizations">;

export const BINDINGS: FieldBindings = {
  who: {
    name: "userId",
    choices: {
      operation: listUsers,
      search: { first: { operation: listUsers } },
      choice: ({ id, email, firstName, lastName }: Person, _page, _about, { words }: Reading) => {
        const name = [firstName, lastName].filter(Boolean).join(" ");
        const label = name && email ? words("person-choice", { name, email }) : name || email || id;
        return { value: id, label };
      },
    },
  },
  perm: { name: "permission", rules: { minLength: 3, maxLength: 120 } },
  org: {
    name: "organization",
    choices: {
      operation: listOrganizations,
      choice: ({ key, name }: Organization) => ({ value: key, label: `${name} (${key})` }),
    },
  },
};

/** Which list a field needs. Whoever may not read it asks about themselves, here. */
export const NEEDS = { who: listUsers, org: listOrganizations } as const;
