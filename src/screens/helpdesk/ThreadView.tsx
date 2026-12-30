"use client";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { RelativeTime } from "@/components/ui/relative-time";
import { SkeletonText } from "@/components/ui/skeleton";
import { useNow } from "@/hooks/useNow";
import {
  editHelpdeskConversationNote,
  redactHelpdeskConversationMessage,
} from "@/lib/api/generated/quarkino-operations";
import { cn } from "@/lib/cn";
import { ReadFailure } from "@/lib/pages/blocks";
import { CARD_LINK } from "@/lib/pages/block-card";
import { PageIcon } from "@/lib/pages/icons";
import { usePage } from "@/lib/pages/PageProvider";

import {
  eventLine,
  eventNote,
  mayEditNote,
  mayRedact,
  nameOf,
  requesterOf,
  type Message,
  type Names,
  type Opened,
} from "./desk";
import type { useThread } from "./desk-reads";
import { useDeskLive } from "./live";
import { OpenAttachment } from "./OpenAttachment";

function EventLine({ message, names }: { message: Message; names: Names }) {
  const { reading } = usePage();
  const note = eventNote(message);
  return (
    <li className="flex flex-col items-center gap-1 px-4 py-1 text-center">
      <p className="text-theme-xs text-foreground-muted">
        {eventLine(message, names, reading)} <RelativeTime value={message.createdAt} />
      </p>
      {note && (
        <p className="border-warning/40 bg-warning-subtle text-theme-sm text-foreground rounded-control max-w-full border px-3 py-2 text-start wrap-anywhere whitespace-pre-wrap">
          <span className="text-warning-strong text-theme-xs mb-1 flex items-center gap-1 font-semibold">
            <PageIcon name="lock" className="size-3.5" />
            {reading.words("note-mark")}
          </span>
          <bdi>{note}</bdi>
        </p>
      )}
    </li>
  );
}

function Said({
  message,
  opened,
  me,
  onStale,
}: {
  message: Message;
  opened: Opened;
  me: string | undefined;
  onStale: () => void;
}) {
  const { offered, reading, tools } = usePage();
  const { words } = reading;
  const now = useNow();
  const { conversation } = opened;
  const asked = message.authorType === "REQUESTER";
  const note = message.visibility === "INTERNAL";
  // Never an account's name: only the one the conversation was opened under.
  const who = asked
    ? requesterOf(conversation, reading)
    : nameOf(message.author) || words("automatic");
  const about = { conversationId: conversation.id, message };
  return (
    <li className={cn("flex min-w-0 flex-col gap-1", asked ? "items-start" : "items-end")}>
      <p className="text-theme-xs text-foreground-muted flex flex-wrap items-center gap-x-2 px-1">
        <bdi className="text-foreground font-semibold">{who}</bdi>
        {note && (
          <span className="text-warning-strong inline-flex items-center gap-1 font-semibold">
            <PageIcon name="lock" className="size-3.5" />
            {words("note-mark")}
          </span>
        )}
        <RelativeTime value={message.createdAt} />
        {message.editedAt && <span>{words("edited")}</span>}
      </p>
      <div
        className={cn(
          "rounded-surface flex max-w-5/6 min-w-0 flex-col gap-2 px-4 py-2.5",
          message.redactedAt
            ? "border-border-strong text-foreground-muted border border-dashed italic"
            : note
              ? "border-warning-strong bg-warning-subtle text-foreground border"
              : asked
                ? "bg-surface-raised text-foreground"
                : "bg-primary-subtle text-foreground",
        )}
      >
        {message.redactedAt ? (
          <p className="text-theme-sm">{words("redacted")}</p>
        ) : (
          <>
            {message.body && (
              <p
                dir="auto"
                className="text-theme-sm leading-prose wrap-anywhere whitespace-pre-wrap"
              >
                {message.body}
              </p>
            )}
            {message.attachments.map((file) => (
              <OpenAttachment
                key={file.id}
                file={file}
                conversationId={conversation.id}
                onGone={onStale}
              />
            ))}
          </>
        )}
      </div>
      <div className="flex gap-1">
        {now !== null && mayEditNote(message, me, now) && offered(editHelpdeskConversationNote) && (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className={CARD_LINK}
            onClick={() => tools.open("editNote", about)}
          >
            {words("edit-note")}
          </Button>
        )}
        {mayRedact(message) && offered(redactHelpdeskConversationMessage) && (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="text-foreground-muted"
            onClick={() => tools.open("redact", about)}
          >
            {words("take-back")}
          </Button>
        )}
      </div>
    </li>
  );
}

/**
 * What was said, the oldest first. It opens at its end and stays there as messages
 * arrive, unless the operator has scrolled up to read.
 */
export function ThreadView({
  opened,
  thread,
  names,
  me,
}: {
  opened: Opened;
  thread: ReturnType<typeof useThread>;
  names: Names;
  me: string | undefined;
}) {
  const { reading } = usePage();
  const { words } = reading;
  const { data, error, refetch, older, readingOlder, olderFailed } = thread;
  const box = React.useRef<HTMLDivElement>(null);
  const atEnd = React.useRef(true);
  const typing = useDeskLive().attention.requesterTyping;
  const last = data?.messages.at(-1)?.seq;

  React.useLayoutEffect(() => {
    const node = box.current;
    if (node && atEnd.current) node.scrollTop = node.scrollHeight;
  }, [last, typing]);

  if (error && !data) return <ReadFailure error={error} onRetry={() => void refetch()} />;
  if (!data) {
    return (
      <div className="p-4">
        <SkeletonText lines={6} />
      </div>
    );
  }
  return (
    <div
      ref={box}
      tabIndex={0}
      role="log"
      aria-label={words("thread")}
      className="focus-visible:outline-ring min-h-0 flex-1 overflow-y-auto p-4 focus-visible:outline-2 focus-visible:-outline-offset-2"
      onScroll={({ currentTarget: node }) => {
        atEnd.current = node.scrollHeight - node.scrollTop - node.clientHeight < 48;
      }}
    >
      {data.hasOlder && (
        <div className="mb-4 flex flex-col items-center gap-2">
          {olderFailed && (
            <p role="alert" className="text-theme-xs text-danger-strong">
              {words("older-failed")}
            </p>
          )}
          <Button
            type="button"
            size="sm"
            variant="outline"
            loading={readingOlder}
            onClick={() => {
              atEnd.current = false;
              void older();
            }}
          >
            {words("older-messages")}
          </Button>
        </div>
      )}
      <ol className="flex flex-col gap-4">
        {data.messages.map((message) =>
          message.kind === "EVENT" ? (
            <EventLine key={message.id} message={message} names={names} />
          ) : (
            <Said
              key={message.id}
              message={message}
              opened={opened}
              me={me}
              onStale={() => void refetch()}
            />
          ),
        )}
      </ol>
      {data.messages.length === 0 && (
        <p className="text-theme-sm text-foreground-muted text-center">{words("no-messages")}</p>
      )}
      {typing && (
        <p className="text-theme-xs text-foreground-muted mt-4">
          {words("is-typing", { name: requesterOf(opened.conversation, reading) })}
        </p>
      )}
    </div>
  );
}
