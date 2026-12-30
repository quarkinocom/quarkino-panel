import { listRoles } from "@/lib/api/generated/quarkino-operations";
import type { Row } from "@/lib/api/shapes";
import type { FieldBindings } from "@/lib/pages/binding";
import { holdsAll } from "@/screens/roles/capabilities";
import { roleName } from "@/screens/roles/system-roles";

import type { HeldRoles } from "./users";

/** The roles that may be given by whoever holds `mine`, and those the account has. */
export const rolesField = (
  held: HeldRoles,
  mine: readonly string[] | undefined,
): FieldBindings => ({
  roles: {
    name: "roleIds",
    choices: {
      operation: listRoles,
      choice: (role: Row<"listRoles", "roles">, _page, _about, { words }) =>
        held.roles.some(({ id }) => id === role.id) || holdsAll(mine, role.capabilities)
          ? { value: role.id, label: roleName(role, words) }
          : null,
    },
  },
});
