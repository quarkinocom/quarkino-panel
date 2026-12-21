import { listUsers } from "@/lib/api/generated/quarkino-operations";
import type { Row } from "@/lib/api/shapes";
import type { FieldBindings } from "@/lib/pages/binding";

/** Who may use a label. */
export const OPERATORS: FieldBindings = {
  ops: {
    name: "userIds",
    choices: {
      // The server takes administrators and nobody else.
      operation: { ...listUsers, path: `${listUsers.path}?role=ADMIN` },
      params: () => ({}),
      choice: ({ id, email, firstName, lastName }: Row<"listUsers", "users">) => {
        const name = [firstName, lastName].filter(Boolean).join(" ");
        return { value: id, label: [name, email].filter(Boolean).join(" · ") || id };
      },
    },
    errors: ["label.unknown_operator"],
  },
};
