import { listUsers } from "@/lib/api/generated/quarkino-operations";
import type { Row } from "@/lib/api/shapes";
import type { FieldBinding, FieldChoice } from "@/lib/pages/binding";

import { nameOf } from "./users";

type Listed = Row<"listUsers", "users">;

/** A person as an option: the name, and the email that tells two of the same name apart. */
export const userOption = (user: Listed): FieldChoice => {
  const name = nameOf(user);
  return {
    value: user.id,
    label: user.email && name !== user.email ? `${name} · ${user.email}` : name || user.id,
  };
};

/**
 * Any user, found on the server by name, email or phone. For a field that names a
 * customer by id: the screens that act on one customer start from it.
 */
export const pickUser = (name: string): FieldBinding => ({
  name,
  choices: {
    operation: listUsers,
    search: { first: { operation: listUsers } },
    choice: (user: Listed) => userOption(user),
  },
});
