import { useQuery } from "@tanstack/react-query";

import type { AppError } from "@/lib/api/app-error";
import { listCollectionItems } from "@/lib/api/generated/quarkino-operations";
import { queryKeys } from "@/lib/api/query-keys";
import { useApi } from "@/lib/api/react/hooks";
import { useKeyRoot } from "@/lib/api/react/useKeyRoot";
import type { Answer, Row } from "@/lib/api/shapes";
import { fillPath } from "@/lib/pages/schema";
import { resourceOf, usePage } from "@/lib/pages/PageProvider";

export type Member = Row<"listCollectionItems", "items">;

/** The most worth reading to arrange in one window. */
export const MOST = 500;
const PAGE = 100;

/** Every member of a collection, in the order the server holds them. */
export function useMembers(id: string) {
  const { config } = usePage();
  const api = useApi();
  const root = useKeyRoot();
  return useQuery<readonly Member[], AppError>({
    queryKey: queryKeys.detail(root, resourceOf(config, listCollectionItems), `all/${id}`),
    queryFn: async ({ signal }) => {
      const members: Member[] = [];
      for (let page = 1; ; page++) {
        const answer = await api.request<Answer<"listCollectionItems">>({
          method: "GET",
          path: fillPath(listCollectionItems.path, { id }),
          query: { page: String(page), pageSize: String(PAGE) },
          signal,
        });
        members.push(...answer.items);
        if (members.length >= answer.total || answer.items.length === 0) return members;
        if (members.length > MOST) return members;
      }
    },
  });
}
