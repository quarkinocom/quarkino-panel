"use client";
import { useRouter, useSearchParams } from "next/navigation";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { SkeletonText } from "@/components/ui/skeleton";
import { cn } from "@/lib/cn";
import { useUnsavedWork } from "@/lib/api/react/unsaved-work";
import { ReadFailure } from "@/lib/pages/blocks";
import { usePage } from "@/lib/pages/PageProvider";

import { ConversationList } from "./ConversationList";
import { ConversationPane } from "./ConversationPane";
import { isQueue, queueFilters, type Queue } from "./desk";
import { useAgent, useMe, useOpened } from "./desk-reads";
import { useAnyDraft } from "./drafts";
import { HelpdeskTabs } from "./HelpdeskTabs";
import { DeskLiveContext, useFollowedDesk } from "./live";
import { setDeparture, useDeparture } from "./moved";
import { QueueFigures } from "./QueueFigures";

/** What narrows the queue, by the server's own names: they stand in the address as they are. */
export const NARROWS = [
  "departmentId",
  "assigneeId",
  "kind",
  "sessionState",
  "status",
  "priority",
  "tag",
] as const;

const PAGE_SIZE = 25;

/**
 * An operator's desk: a queue, the conversation that is open and who is asking.
 *
 * Which queue and what narrows it are in the address, and go along to each
 * conversation, so going back finds the same list. On a phone the list and the
 * conversation are a page each.
 */
export function Desk() {
  const { params } = usePage();
  return (
    <DeskLiveContext.Provider value={useFollowedDesk(useAgent(), params.id)}>
      <Board />
    </DeskLiveContext.Provider>
  );
}

function Board() {
  const { params, reading, tools, viewHref } = usePage();
  const { words } = reading;
  const router = useRouter();
  const address = useSearchParams();
  const me = useMe();
  const id = params.id;
  const { data: opened, error, refetch } = useOpened(id);
  const departed = useDeparture();
  useUnsavedWork(useAnyDraft());

  // Said once: it is over when another conversation is opened.
  React.useEffect(() => {
    if (id !== undefined) setDeparture(null);
  }, [id]);

  const asked = address.get("queue");
  const queue: Queue = isQueue(asked) ? asked : "all";
  const search = address.get("q") ?? "";
  const narrows = Object.fromEntries(
    NARROWS.flatMap((key) => {
      const value = address.get(key);
      return value ? [[key, value]] : [];
    }),
  );
  const narrowed = search !== "" || Object.keys(narrows).length > 0;
  const page = Math.max(1, Number(address.get("page")) || 1);

  const withAddress = (href: string, next: URLSearchParams = new URLSearchParams(address)) => {
    const query = next.toString();
    return query ? `${href}?${query}` : href;
  };
  const here = id === undefined ? viewHref("desk") : viewHref("ticket", { id });
  const change = (values: Record<string, string | undefined>) => {
    const next = new URLSearchParams(address);
    for (const [key, value] of Object.entries(values)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    router.replace(withAddress(here, next), { scroll: false });
  };

  const body = () => {
    if (id === undefined) {
      return (
        <Card className="min-w-0 p-6 max-lg:hidden lg:col-span-8 xl:col-span-9">
          {departed ? (
            <EmptyState
              title={
                departed.team
                  ? words("moved-to", { team: departed.team })
                  : words("moved-elsewhere")
              }
              description={words("moved-body", { name: departed.headline })}
              action={null}
            />
          ) : (
            <EmptyState title={words("choose")} description={words("choose-body")} action={null} />
          )}
        </Card>
      );
    }
    if (error && (error.status === 404 || !opened)) {
      return (
        <div className="min-w-0 lg:col-span-8 xl:col-span-9">
          {error.status === 404 ? (
            <ErrorState
              kind="not-found"
              title={words("not-found")}
              message={words("not-found-body")}
              action={
                <Button type="button" variant="outline" onClick={() => tools.go("desk")}>
                  {words("to-the-desk")}
                </Button>
              }
            />
          ) : (
            <ReadFailure error={error} onRetry={() => void refetch()} />
          )}
        </div>
      );
    }
    if (!opened) {
      return (
        <Card className="min-w-0 p-4 lg:col-span-8 xl:col-span-9">
          <SkeletonText lines={8} />
        </Card>
      );
    }
    return <ConversationPane key={id} opened={opened} />;
  };

  const alone = id !== undefined && "max-lg:hidden";
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <HelpdeskTabs at="desk" className={cn(alone)} />
      {departed && id === undefined && (
        <p
          role="status"
          className="border-success/30 bg-success-subtle text-theme-sm text-foreground rounded-surface border px-4 py-3 lg:sr-only"
        >
          {departed.team ? words("moved-to", { team: departed.team }) : words("moved-elsewhere")}
        </p>
      )}
      <QueueFigures
        queue={queue}
        onQueue={(next) =>
          change({
            queue: next === "all" ? undefined : next,
            page: undefined,
            sessionState: undefined,
          })
        }
        className={cn(alone)}
      />
      <div className="grid min-w-0 items-start gap-4 lg:grid-cols-12">
        <div
          className={cn(
            "min-w-0 lg:col-span-4 lg:max-h-(--pane-height) lg:overflow-y-auto xl:col-span-3",
            alone,
          )}
        >
          <ConversationList
            query={{
              page,
              pageSize: PAGE_SIZE,
              ...(search && { search }),
              // What the operator asks for wins over what the queue starts from.
              filters: { ...queueFilters(queue), ...narrows },
            }}
            onPage={(next) => change({ page: next > 1 ? String(next) : undefined })}
            hrefOf={(one) => withAddress(viewHref("ticket", { id: one }))}
            openId={id}
            me={me}
            narrowed={narrowed}
            onFilter={() =>
              tools.open("filters", { values: { q: search, ...narrows }, apply: change })
            }
            onClear={() =>
              change({
                q: undefined,
                page: undefined,
                ...Object.fromEntries(NARROWS.map((key) => [key, undefined])),
              })
            }
          />
        </div>
        {body()}
      </div>
    </div>
  );
}
