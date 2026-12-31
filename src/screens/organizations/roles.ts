import { listAssignableRoles } from "@/lib/api/generated/quarkino-operations";
import type { Row } from "@/lib/api/shapes";
import type { ChoiceSource, FieldBindings } from "@/lib/pages/binding";
import { storedRoleName } from "@/screens/roles/system-roles";

type Role = Row<"listAssignableRoles", "roles">;

/** Chosen, not left empty: a picker needs a value for it, and the server is sent `null`. */
export const NO_ROLE = "NONE";
export const roleIdOf = (value: unknown): string | null =>
  typeof value === "string" && value !== NO_ROLE ? value || null : null;

/** Exactly the roles this operator may give in that organisation, by the server's own list. */
export const assignable = (organisation?: string): ChoiceSource => ({
  operation: listAssignableRoles,
  ...(organisation && { params: () => ({ id: organisation }) }),
  choice: (role: Role, _page, _about, { words }) => ({
    value: role.id,
    label: storedRoleName(role, words),
    description: words("level", { level: role.level }),
  }),
});

export const invitation = (organisation: string): FieldBindings => ({
  email: { name: "email", rules: { maxLength: 254 } },
  role: { name: "roleId", values: { "no-role": NO_ROLE }, choices: assignable(organisation) },
});
