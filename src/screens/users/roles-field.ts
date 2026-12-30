import { listRoles } from "@/lib/api/generated/quarkino-operations";
import type { Row } from "@/lib/api/shapes";
import type { FieldBindings } from "@/lib/pages/binding";
import type { MayGive } from "@/screens/roles/giving";
import { roleName } from "@/screens/roles/system-roles";

import type { HeldRoles } from "./users";

/** The roles that may be given by this operator, and those the account has. */
export const rolesField = (held: HeldRoles, mayGive: MayGive): FieldBindings => ({
  roles: {
    name: "roleIds",
    choices: {
      operation: listRoles,
      choice: (role: Row<"listRoles", "roles">, _page, _about, { words }) =>
        held.roles.some(({ id }) => id === role.id) || mayGive(role)
          ? { value: role.id, label: roleName(role, words) }
          : null,
    },
  },
});
