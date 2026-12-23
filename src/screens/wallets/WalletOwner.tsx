"use client";
import type { ListQuery } from "@/lib/api/list-query";
import { usePage } from "@/lib/pages/PageProvider";

import { UserPicker } from "../users/UserPicker";

/**
 * Whose wallets the list shows. The operation needs a person's id; the operator
 * finds the person by name or email, and the list asks for that id.
 */
export function WalletOwner({
  query,
  onQueryChange,
}: {
  query: ListQuery;
  onQueryChange: (next: ListQuery) => void;
}) {
  const { reading } = usePage();
  return (
    <div className="max-w-md">
      <UserPicker
        label={reading.words("owner")}
        description={reading.words("owner-help")}
        value={typeof query.filters?.userId === "string" ? query.filters.userId : null}
        onChange={(userId) => {
          const others = { ...query.filters };
          delete others.userId;
          onQueryChange({
            ...query,
            filters: userId ? { ...others, userId } : others,
            page: 1,
          });
        }}
      />
    </div>
  );
}
