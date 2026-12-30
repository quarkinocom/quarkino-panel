"use client";
import * as React from "react";

import { emptyListQuery } from "@/lib/api/list-query";
import type { RowSource } from "@/lib/pages/binding";
import { useRows } from "@/lib/pages/PageTable";

import { eventGroups, flatten, type EventGroup, type EventRow } from "./notifications";

/** As many groups as one answer holds, which is several times what there are. */
const EVERY = emptyListQuery(100);

/** Every event the code announces, out of the groups the server answers. */
export function useEvents(): { events: readonly EventRow[] | undefined; cut: boolean } {
  const { result } = useRows(eventGroups as RowSource<unknown>, EVERY);
  const events = React.useMemo(
    () => result && flatten(result.items as readonly EventGroup[]),
    [result],
  );
  return { events, cut: result?.hasMore ?? false };
}
