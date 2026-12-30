"use client";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { RelativeTime } from "@/components/ui/relative-time";
import { SkeletonText } from "@/components/ui/skeleton";
import { StatusChip } from "@/components/ui/status-chip";
import { cn } from "@/lib/cn";
import type { ListQuery } from "@/lib/api/list-query";
import { formatNumber } from "@/lib/format";
import { BlockHeadRow, CARD_LINK } from "@/lib/pages/block-card";
import { ReadFailure } from "@/lib/pages/blocks";
import { PageIcon } from "@/lib/pages/icons";
import { usePage } from "@/lib/pages/PageProvider";

import { headlineOf, isWaiting, nameOf, requesterOf, standingOf, type Conversation } from "./desk";
import { useQueue } from "./desk-reads";

function Row({
  one,
  href,
  me,
  open,
}: {
  one: Conversation;
  href: string;
  me: string | undefined;
  open: boolean;
}) {
  const { reading } = usePage();
  const { words, locale } = reading;
  const standing = standingOf(one, reading);
  const owner = one.assignee && (one.assignee.id === me ? words("yours") : nameOf(one.assignee));
  return (
    <li className="border-border border-b last:border-b-0">
      <Link
        href={href}
        aria-current={open ? "true" : undefined}
        className={cn(
          "focus-visible:outline-ring flex min-w-0 flex-col gap-1.5 border-s-2 px-4 py-3 focus-visible:outline-2 focus-visible:-outline-offset-2",
          open ? "border-primary bg-primary-subtle" : "hover:bg-surface-raised border-transparent",
        )}
      >
        <span className="flex min-w-0 items-center gap-2">
          <PageIcon
            name={one.ticket ? "mail" : "message"}
            className="text-foreground-subtle size-4 shrink-0"
          />
          <span className="sr-only">{words(one.ticket ? "a-ticket" : "a-chat")}</span>
          <bdi className="text-theme-sm text-foreground min-w-0 flex-1 truncate font-semibold">
            {requesterOf(one, reading)}
          </bdi>
          {one.lastMessageAt && (
            <RelativeTime
              value={one.lastMessageAt}
              className="text-theme-xs text-foreground-muted shrink-0"
            />
          )}
        </span>
        <bdi className="text-theme-sm text-foreground-muted truncate">
          {one.ticket ? headlineOf(one, one.ticket, reading) : one.lastPreview}
        </bdi>
        <span className="flex min-w-0 items-center gap-2">
          <StatusChip tone={standing.tone} size="sm">
            {standing.label}
          </StatusChip>
          <span className="text-theme-xs text-foreground-muted min-w-0 flex-1 truncate">
            {isWaiting(one.session) && one.session ? (
              <>
                {words("waiting-since")} <RelativeTime value={one.session.queuedAt} />
              </>
            ) : (
              owner
            )}
          </span>
          {one.unread > 0 && (
            <span className="bg-primary text-on-primary text-theme-xs rounded-chip min-w-5 shrink-0 px-1.5 text-center font-semibold tabular-nums">
              <span aria-hidden="true">{formatNumber(one.unread, { locale })}</span>
              <span className="sr-only">{words("unread", { count: one.unread })}</span>
            </span>
          )}
        </span>
      </Link>
    </li>
  );
}

/** One queue, the last written first, asked again every few seconds. */
export function ConversationList({
  query,
  onPage,
  hrefOf,
  openId,
  me,
  narrowed,
  onFilter,
  onClear,
}: {
  query: ListQuery;
  onPage: (page: number) => void;
  hrefOf: (id: string) => string;
  openId: string | undefined;
  me: string | undefined;
  /** Something beside the queue narrows it. */
  narrowed: boolean;
  onFilter: () => void;
  onClear: () => void;
}) {
  const { reading, t, viewHref } = usePage();
  const { data, error, refetch } = useQueue(query);
  const { words } = reading;
  const pages = data?.total ? Math.ceil(data.total / query.pageSize) : 1;

  const body = () => {
    if (error && !data) return <ReadFailure error={error} onRetry={() => void refetch()} />;
    if (!data) {
      return (
        <div className="p-4">
          <SkeletonText lines={6} />
        </div>
      );
    }
    if (data.items.length === 0) {
      return (
        <div className="p-4">
          <EmptyState
            title={t("views.table.empty.title")}
            description={words(narrowed ? "none-match" : "queue-empty")}
            action={
              narrowed ? (
                <Button type="button" variant="outline" size="sm" onClick={onClear}>
                  {words("clear-filters")}
                </Button>
              ) : null
            }
          />
        </div>
      );
    }
    return (
      <>
        <ul>
          {data.items.map((one) => (
            <Row key={one.id} one={one} href={hrefOf(one.id)} me={me} open={one.id === openId} />
          ))}
        </ul>
        {pages > 1 && (
          <div className="border-border flex items-center justify-between gap-2 border-t p-3">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={query.page <= 1}
              onClick={() => onPage(query.page - 1)}
            >
              {words("newer-page")}
            </Button>
            <span className="text-theme-xs text-foreground-muted">
              {words("page-of", { page: query.page, pages })}
            </span>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={query.page >= pages}
              onClick={() => onPage(query.page + 1)}
            >
              {words("older-page")}
            </Button>
          </div>
        )}
      </>
    );
  };

  return (
    <Card className="min-w-0 gap-0 overflow-hidden py-0">
      <BlockHeadRow ruled className="pt-3">
        <h2 className="text-foreground font-semibold">{words("open-conversations")}</h2>
        <div className="flex items-center">
          <Button
            type="button"
            size="sm"
            variant="ghost"
            aria-pressed={narrowed}
            className={CARD_LINK}
            startIcon={<PageIcon name="search" />}
            onClick={onFilter}
          >
            {words("filter")}
          </Button>
          <Button asChild size="sm" variant="ghost" className={CARD_LINK}>
            <Link href={viewHref("table")}>
              <PageIcon name="table" />
              {words("table")}
            </Link>
          </Button>
        </div>
      </BlockHeadRow>
      {error && data && (
        <p role="status" className="text-theme-xs text-foreground-muted px-4 pt-2">
          {words("stale-list")}
        </p>
      )}
      {body()}
    </Card>
  );
}
