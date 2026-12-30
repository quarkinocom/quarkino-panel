import type { FieldBindings } from "@/lib/pages/binding";

import { pickUser, userOption } from "./pick";
import type { User } from "./users";

const picked = pickUser("fromUserId");

/** Which account is merged in, never the one it goes into, and how it is known to be the same person's. */
export const absorbFields: FieldBindings = {
  src: {
    ...picked,
    choices: {
      ...picked.choices!,
      choice: (user: Parameters<typeof userOption>[0], _page, about: User) =>
        user.id === about.id ? null : userOption(user),
    },
  },
  reason: { name: "reason", rules: { maxLength: 500 } },
};
