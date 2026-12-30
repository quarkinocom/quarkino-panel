"use client";
import * as React from "react";

import { CardContent } from "@/components/ui/card";
import { ErrorState } from "@/components/ui/error-state";
import { Item, ItemContent, ItemDescription, ItemGroup, ItemTitle } from "@/components/ui/item";
import { RelativeTime } from "@/components/ui/relative-time";
import { Skeleton } from "@/components/ui/skeleton";
import { listAuditLogs } from "@/lib/api/generated/quarkino-operations";
import type { Answer, Row } from "@/lib/api/shapes";
import type { RecordSource } from "@/lib/pages/binding";
import { BlockCard } from "@/lib/pages/block-card";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

export type AuditLog = Row<"listAuditLogs", "logs">;

/** One page of the log: a record's own changes, the newest first. */
const MOST = "50";

/**
 * What was done to one record, as the audit log keeps it: who, what in the
 * core's own words, and when. Its page needs these under `words`: `history-by`
 * (given `name` and `what`), `history-system`, `history-none`, `history-hidden`.
 */
export function RecordHistory({
  targetType,
  targetId,
  title,
  detail,
}: {
  targetType: string;
  targetId: string;
  /** Instead of the core's name for what was done, given who did it. */
  title?: (log: AuditLog, name: string) => string;
  /** One line under it, from what the log kept beside it. */
  detail?: (log: AuditLog) => string | null;
}) {
  const { offered, reading } = usePage();
  const { words } = reading;
  const readable = offered(listAuditLogs);
  const {
    record: logs,
    error,
    refetch,
  } = useRecord<readonly AuditLog[]>(
    React.useMemo<RecordSource<readonly AuditLog[]> | undefined>(
      () =>
        readable
          ? {
              operation: listAuditLogs,
              query: () => ({ targetType, targetId, pageSize: MOST }),
              pick: (answer: Answer<"listAuditLogs">) => answer.logs,
            }
          : undefined,
      [readable, targetType, targetId],
    ),
  );
  const said = (body: string) => <p className="text-theme-sm text-foreground-muted">{body}</p>;
  return (
    <BlockCard>
      <CardContent>
        {!readable ? (
          said(words("history-hidden"))
        ) : error && !logs ? (
          <ErrorState message={error.message} onRetry={() => void refetch()} />
        ) : !logs ? (
          <Skeleton className="h-24 w-full" />
        ) : logs.length === 0 ? (
          said(words("history-none"))
        ) : (
          <ItemGroup separated>
            {logs.map((log) => {
              const name = log.actor?.displayName ?? words("history-system");
              const under = detail?.(log);
              return (
                <Item key={log.id}>
                  <ItemContent>
                    <ItemTitle>
                      {title?.(log, name) ?? words("history-by", { name, what: log.actionLabel })}
                    </ItemTitle>
                    {under && <ItemDescription>{under}</ItemDescription>}
                  </ItemContent>
                  <RelativeTime value={log.createdAt} />
                </Item>
              );
            })}
          </ItemGroup>
        )}
      </CardContent>
    </BlockCard>
  );
}
