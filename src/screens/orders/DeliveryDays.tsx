"use client";
import * as React from "react";

import { useNow } from "@/hooks/useNow";
import { withRange, type ListQuery } from "@/lib/api/list-query";
import { addCalendarDays, fromIsoDay, toIsoDay } from "@/lib/calendar";
import { isoDayIn } from "@/lib/format";
import { Note } from "@/lib/pages/PageDialogs";
import { usePage } from "@/lib/pages/PageProvider";

/** Today and the two days after it, which is what a round is planned over. */
const DAYS = 3;

/** Above the deliveries: what the list leaves out, and the days it opens on. */
export function DeliveryDays({
  query,
  onQueryChange,
}: {
  query: ListQuery;
  onQueryChange: (next: ListQuery) => void;
}) {
  const { words } = usePage().reading;
  const now = useNow();
  const chosen = Boolean(query.range?.from || query.range?.to);
  const opened = React.useRef(false);
  React.useEffect(() => {
    // Once: an operator who clears the days is asked for others, and not given these again.
    if (opened.current || now === null) return;
    opened.current = true;
    if (chosen) return;
    const from = isoDayIn(now);
    const to = toIsoDay(addCalendarDays(fromIsoDay(from), DAYS - 1));
    onQueryChange(withRange(query, { from, to }));
  }, [chosen, now, onQueryChange, query]);
  return <Note tone="info">{words("deliveries-note")}</Note>;
}
