"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import * as React from "react";

import {
  isListQueryParam,
  listQueryFromParams,
  listQueryToParams,
  type ListQuery,
} from "@/lib/api/list-query";

/**
 * A `ListQuery` that lives in the address bar.
 *
 * Separate from both the table and the filter bar, because neither should own
 * the URL: `DataTable` has to render inside a catalogue cell where there is no
 * route to write to, and `FilterBar` has to work in a modal. The caller
 * composes them, and this is the one line that makes a filtered list
 * linkable — which is the same line that makes it survive a reload and a back
 * navigation, since those are the same mechanism.
 *
 * **`replace`, not `push`.** Typing four characters into a search box should
 * not put four entries in the history: an operator pressing Back expects the
 * page they came from, not the letter they came from. Paging is the same
 * argument at a coarser grain.
 */
export function useListQueryUrl(defaults: {
  pageSize: number;
  pageSizes?: readonly number[];
}): [ListQuery, (next: ListQuery) => void] {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  // Parsed on every render rather than held in state, so the browser's own
  // Back button is the source of truth. A copy in state would need syncing to
  // the URL in both directions, and the direction people forget is the one
  // where history changes underneath them.
  const query = React.useMemo(
    () => listQueryFromParams(new URLSearchParams(params.toString()), defaults),
    [params, defaults],
  );

  const setQuery = React.useCallback(
    (next: ListQuery) => {
      const written = listQueryToParams(next, defaults);
      /**
       * Everything in the URL this hook does not own, carried through.
       *
       * `listQueryToParams` builds a fresh `URLSearchParams`, so without this
       * the hook silently deleted every parameter beside the query — and it
       * did: `SavedViews` calls `activeId` "the id in the URL, so a view is
       * linkable", and one character typed into the search box unlinked it.
       * `ListShell`'s scope is the second value with the same problem.
       *
       * Appended after, so the same inputs always produce the same string and
       * a `replace` is never a no-op that looks like a change.
       */
      for (const [key, value] of new URLSearchParams(params.toString())) {
        if (!isListQueryParam(key)) written.append(key, value);
      }
      const search = written.toString();
      router.replace(search ? `${pathname}?${search}` : pathname, { scroll: false });
    },
    [router, pathname, params, defaults],
  );

  return [query, setQuery];
}
