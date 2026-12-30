"use client";
import { useQueries } from "@tanstack/react-query";

import { emptyListQuery } from "@/lib/api/list-query";
import { queryKeys } from "@/lib/api/query-keys";
import { useApi } from "@/lib/api/react/hooks";
import { useKeyRoot } from "@/lib/api/react/useKeyRoot";
import type { FormValues } from "@/lib/forms/types";

import type { ChoiceSource, FieldChoice } from "./binding";
import { resourceOf, usePage } from "./PageProvider";
import { fillPath } from "./schema";

/** What a choice is told the form holds, outside a form or before anything is typed. */
const NOTHING: FormValues = {};

/** Options are asked for a page at a time, and this is the largest one. */
const CHOICES = 100;
/** Past this many pages it is no longer a list anyone picks from, and the reading stops. */
const PAGES = 10;

/** The options that other operations answer, by the id of the field or filter that offers them. */
export function useChoices(
  asked: readonly { id: string; choices: ChoiceSource }[],
  about?: unknown,
  values: FormValues = NOTHING,
): { byId: Record<string, FieldChoice[]>; failed: boolean; pending: boolean } {
  const { config, params, reading, offered } = usePage();
  const api = useApi();
  const root = useKeyRoot();
  // Choices this role may not read are not asked for: the answer would be a
  // refusal on a page it may open. The field, filter or column is left without them.
  const readable = asked.filter(({ choices }) => offered(choices.operation));

  const queries = readable.map(({ choices: { operation, params: own, pick, query: always } }) => {
    const path = fillPath(operation.path, own?.(params, about as never) ?? params);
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
    // What the source always asks for, such as only the people of one role.
    const query = {
      ...emptyListQuery(Math.min(CHOICES, list.maxPageSize ?? CHOICES)),
      ...always?.(params, about as never),
    };
    return {
      // Not the name of the first page alone, which a table may have read.
      queryKey: queryKeys.list(root, `${resource}#${path}#choices`, query),
      queryFn: async ({ signal }: { signal: AbortSignal }): Promise<unknown> => {
        const items: unknown[] = [];
        let next = query;
        for (let page = 1; ; page += 1) {
          const answer = await api.list<unknown>(path, list, next, signal);
          items.push(...answer.items);
          if (!answer.hasMore || page === PAGES) return { items };
          next = { ...query, page: page + 1, cursor: answer.nextCursor ?? undefined };
        }
      },
    };
  });
  // Two fields can be offered from one answer: it is asked for once, and read by both.
  const names = queries.map(({ queryKey }) => JSON.stringify(queryKey));
  const unique = [...new Set(names)];
  const answers = useQueries({ queries: unique.map((name) => queries[names.indexOf(name)]!) });

  const byId: Record<string, FieldChoice[]> = Object.fromEntries(asked.map(({ id }) => [id, []]));
  readable.forEach(({ id, choices }, index) => {
    const answer = answers[unique.indexOf(names[index]!)]?.data;
    const rows =
      answer === undefined
        ? []
        : choices.pick
          ? choices.pick(answer as never)
          : ((answer as { items?: readonly unknown[] }).items ?? []);
    byId[id] = rows.flatMap(
      (row) => choices.choice(row as never, params, about as never, reading, values) ?? [],
    );
  });
  return {
    byId,
    failed: answers.some((answer) => answer.isError),
    pending: answers.some((answer) => answer.isPending),
  };
}
