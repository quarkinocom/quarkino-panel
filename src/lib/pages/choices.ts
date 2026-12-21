"use client";
import { useQueries } from "@tanstack/react-query";

import { emptyListQuery } from "@/lib/api/list-query";
import { queryKeys } from "@/lib/api/query-keys";
import { useApi } from "@/lib/api/react/hooks";
import { useKeyRoot } from "@/lib/api/react/useKeyRoot";

import type { ChoiceSource, FieldChoice } from "./binding";
import { resourceOf, usePage } from "./PageProvider";
import { fillPath } from "./schema";

/** Options are asked for a page at a time, and this is the largest one. */
const CHOICES = 100;

/** The options that other operations answer, by the id of the field or filter that offers them. */
export function useChoices(
  asked: readonly { id: string; choices: ChoiceSource }[],
  about?: unknown,
): { byId: Record<string, FieldChoice[]>; failed: boolean } {
  const { config, params, reading } = usePage();
  const api = useApi();
  const root = useKeyRoot();

  const answers = useQueries({
    queries: asked.map(({ choices: { operation, params: own, pick } }) => {
      const path = fillPath(operation.path, own?.(params) ?? params);
      const resource = resourceOf(config, operation);
      if (pick || !operation.list) {
        return {
          // The name a page's own read of the same answer has.
          queryKey: queryKeys.detail(root, resource, path),
          queryFn: ({ signal }: { signal: AbortSignal }): Promise<unknown> =>
            api.request<unknown>({ method: "GET", path, signal }),
        };
      }
      const list = operation.list;
      const query = emptyListQuery(Math.min(CHOICES, list.maxPageSize ?? CHOICES));
      return {
        queryKey: queryKeys.list(root, `${resource}#${path}`, query),
        queryFn: ({ signal }: { signal: AbortSignal }): Promise<unknown> =>
          api.list<unknown>(path, list, query, signal),
      };
    }),
  });

  const byId: Record<string, FieldChoice[]> = {};
  asked.forEach(({ id, choices }, index) => {
    const answer = answers[index]?.data;
    const rows =
      answer === undefined
        ? []
        : choices.pick
          ? choices.pick(answer as never)
          : ((answer as { items?: readonly unknown[] }).items ?? []);
    byId[id] = rows.flatMap(
      (row) => choices.choice(row as never, params, about as never, reading) ?? [],
    );
  });
  return { byId, failed: answers.some((answer) => answer.isError) };
}
