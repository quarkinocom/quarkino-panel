"use client";
import Link from "next/link";
import * as React from "react";

import { ActionSheet } from "@/components/ui/action-sheet";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { FactList } from "@/components/ui/fact-list";
import { StatusChip } from "@/components/ui/status-chip";
import {
  postHelpdeskConversationMessage,
  postHelpdeskConversationReceipt,
  updateHelpdeskTicket,
} from "@/lib/api/generated/quarkino-operations";
import { useApi } from "@/lib/api/react/hooks";
import { formatList } from "@/lib/format";
import { CARD_LINK, BlockHeadRow, SectionCard } from "@/lib/pages/block-card";
import { PageIcon } from "@/lib/pages/icons";
import { Note } from "@/lib/pages/PageDialogs";
import { usePhoneHeading } from "@/lib/pages/own-heading";
import { usePage } from "@/lib/pages/PageProvider";
import { fillPath } from "@/lib/pages/schema";

import { Composer } from "./Composer";
import {
  headlineOf,
  isClosed,
  isLive,
  isWaiting,
  lastSeqOf,
  nameOf,
  statusChip,
  type Names,
  type Opened,
} from "./desk";
import { useMe, useNames, useThread } from "./desk-reads";
import { useDeskLive, useToldAttention } from "./live";
import { RequesterPanel } from "./RequesterPanel";
import { ThreadView } from "./ThreadView";
import { useConversationActs, type Act } from "./useConversationActs";

/** The ticket this one follows, and each that follows it. */
function Related({ opened }: { opened: Opened }) {
  const { reading, viewHref } = usePage();
  const { words } = reading;
  const { followUpOf, followUps } = opened.related;
  const lines = [
    ...(followUpOf ? [{ ...followUpOf, said: "follows" }] : []),
    ...followUps.map((one) => ({ ...one, said: "continued-in" })),
  ];
  return lines.map(({ conversationId, number, said }) => (
    <div
      key={`${said}-${conversationId}`}
      className="border-info/30 bg-info-subtle rounded-surface flex shrink-0 items-center justify-between gap-3 border px-4 py-2"
    >
      <p className="text-theme-sm text-foreground font-medium">
        {words(said, { number: String(number) })}
      </p>
      <Button asChild size="sm" variant="ghost" className={CARD_LINK}>
        <Link href={viewHref("ticket", { id: conversationId })}>{words("open")}</Link>
      </Button>
    </div>
  ));
}

/** Tells the server how far this operator has read, while the thread is in front of them. */
function useReceipt(opened: Opened, readTo: number) {
  const api = useApi();
  const { offered } = usePage();
  const { id, readSeq } = opened.conversation;
  const told = React.useRef(readSeq);
  const allowed = offered(postHelpdeskConversationReceipt);
  React.useEffect(() => {
    const tell = () => {
      if (!allowed || document.hidden || readTo <= Math.max(told.current, readSeq)) return;
      const before = told.current;
      told.current = readTo;
      // Nothing is said of a failure: the next message tells it again.
      api
        .request({
          method: postHelpdeskConversationReceipt.method,
          path: fillPath(postHelpdeskConversationReceipt.path, { id }),
          body: { readSeq: readTo },
        })
        .catch(() => {
          told.current = before;
        });
    };
    tell();
    document.addEventListener("visibilitychange", tell);
    return () => document.removeEventListener("visibilitychange", tell);
  }, [allowed, api, id, readSeq, readTo]);
}

function TicketFacts({ opened, team }: { opened: Opened; team: string | undefined }) {
  const { offered, reading, tools } = usePage();
  const { words, locale } = reading;
  const { conversation, ticket } = opened;
  if (!ticket) return null;
  const status = statusChip(ticket.status, reading);
  const unset = words("not-given");
  return (
    <SectionCard
      title={words("ticket-n", { number: String(ticket.number) })}
      actions={
        offered(updateHelpdeskTicket) &&
        !isClosed(opened) && (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className={CARD_LINK}
            startIcon={<PageIcon name="edit" />}
            onClick={() => tools.open("ticket", opened)}
          >
            {words("change")}
          </Button>
        )
      }
    >
      <FactList
        layout="aligned"
        items={[
          {
            id: "status",
            label: words("status"),
            value: (
              <StatusChip tone={status.tone} size="sm">
                {status.label}
              </StatusChip>
            ),
            missingReason: unset,
          },
          {
            id: "priority",
            label: words("priority"),
            value: words(`priority-${ticket.priority}`),
            missingReason: unset,
          },
          {
            id: "team",
            label: words("team"),
            value: team,
            missingReason: words("no-team"),
            missingShown: words("no-team"),
          },
          {
            id: "assignee",
            label: words("assignee"),
            value: nameOf(conversation.assignee) || null,
            missingReason: words("nobody"),
            missingShown: words("nobody"),
          },
          {
            id: "tags",
            label: words("tags"),
            value: conversation.tags.length > 0 ? formatList(conversation.tags, { locale }) : null,
            missingReason: words("no-tags"),
            missingShown: words("no-tags"),
          },
        ]}
      />
    </SectionCard>
  );
}

function More({ acts, busy }: { acts: readonly Act[]; busy: boolean }) {
  const { reading } = usePage();
  if (acts.length === 0) return null;
  return (
    <SectionCard title={reading.words("more")} flush>
      <ul>
        {acts.map(({ id, label, icon, danger, run }) => (
          <li key={id} className="border-border border-b last:border-b-0">
            <button
              type="button"
              disabled={busy}
              onClick={run}
              className={
                danger
                  ? "text-theme-sm text-danger-strong hover:bg-surface-raised focus-visible:outline-ring flex min-h-12 w-full items-center gap-3 px-4 text-start font-medium focus-visible:outline-2 focus-visible:-outline-offset-2"
                  : "text-theme-sm text-foreground hover:bg-surface-raised focus-visible:outline-ring flex min-h-12 w-full items-center gap-3 px-4 text-start font-medium focus-visible:outline-2 focus-visible:-outline-offset-2"
              }
            >
              <PageIcon name={icon} />
              <span className="min-w-0 flex-1">{label}</span>
              <PageIcon
                name="chevFwd"
                className="text-foreground-subtle size-4 shrink-0 rtl:rotate-180"
              />
            </button>
          </li>
        ))}
      </ul>
    </SectionCard>
  );
}

/** Colleagues who have the same conversation open, before two of them answer it. */
function AlsoHere({ names }: { names: Names }) {
  const { words, locale } = usePage().reading;
  const { looking, typing } = useDeskLive().attention;
  const who = typing.length > 0 ? typing : looking;
  if (who.length === 0) return null;
  return (
    <div role="status">
      <Note tone="warning">
        {words(typing.length > 0 ? "also-typing" : "also-open", {
          names: formatList(
            who.map((id) => names.person(id) ?? words("a-colleague")),
            { locale },
          ),
          count: who.length,
        })}
      </Note>
    </div>
  );
}

/** One conversation: its thread and what may be written to it, with who is asking beside it. */
export function ConversationPane({ opened }: { opened: Opened }) {
  const { offered, reading, tools } = usePage();
  const { words } = reading;
  const me = useMe();
  const { conversation, session, ticket } = opened;
  const thread = useThread(conversation.id);
  const names = useNames(opened, thread.data);
  const { busy, head, more, offers, pickUp } = useConversationActs(opened);
  const [sheet, setSheet] = React.useState(false);
  const readTo = lastSeqOf(thread.data);
  useReceipt(opened, readTo);
  const tellTyping = useToldAttention(conversation.id);

  const title = headlineOf(conversation, ticket, reading);
  usePhoneHeading(title);
  const closed = isClosed(opened);
  const team = conversation.departmentId ? names.team(conversation.departmentId) : undefined;
  const owner = nameOf(conversation.assignee);
  const all = [...head, ...more];
  return (
    <>
      <div className="flex min-h-0 min-w-0 flex-col gap-3 lg:col-span-8 lg:max-h-(--pane-height) xl:col-span-6">
        <Related opened={opened} />
        <AlsoHere names={names} />
        <Card className="min-h-0 min-w-0 flex-1 gap-0 overflow-hidden py-0">
          <BlockHeadRow ruled className="shrink-0 pt-3">
            <div className="min-w-0">
              <h2 className="text-foreground font-semibold wrap-anywhere max-lg:sr-only">
                <bdi>{title}</bdi>
              </h2>
              <p className="text-theme-xs text-foreground-muted">
                {isLive(session) || !ticket
                  ? words(isLive(session) ? "live-chat" : "chat-ended")
                  : words("a-ticket")}
                {" · "}
                {owner ? words("owned-by", { name: owner }) : words("nobody")}
              </p>
            </div>
            <div className="flex items-center max-lg:hidden">
              {head.map(({ id, label, icon, run }) => (
                <Button
                  key={id}
                  type="button"
                  size="sm"
                  variant="ghost"
                  className={CARD_LINK}
                  disabled={busy}
                  startIcon={<PageIcon name={icon} />}
                  onClick={run}
                >
                  {label}
                </Button>
              ))}
            </div>
            <div className="flex items-center gap-1 lg:hidden">
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className={CARD_LINK}
                onClick={() => tools.open("requester", opened)}
              >
                {words("requester")}
              </Button>
              {all.length > 0 && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  aria-haspopup="dialog"
                  aria-label={words("more")}
                  onClick={() => setSheet(true)}
                >
                  <PageIcon name="more" />
                </Button>
              )}
            </div>
          </BlockHeadRow>
          <ThreadView opened={opened} thread={thread} names={names} me={me} />
        </Card>
        {isWaiting(session) && pickUp ? (
          <div className="border-info/30 bg-info-subtle rounded-surface flex shrink-0 flex-wrap items-center justify-between gap-3 border p-4">
            <div className="min-w-0 flex-1">
              <p className="text-foreground font-semibold">{words("waiting-title")}</p>
              <p className="text-theme-sm text-foreground-muted">{words("waiting-body")}</p>
            </div>
            <Button type="button" loading={busy} onClick={pickUp}>
              {words("act-pick-up-chat")}
            </Button>
          </div>
        ) : closed ? (
          <Note tone="info">{words("closed-says")}</Note>
        ) : (
          <>
            {pickUp && (
              <div className="flex shrink-0 justify-end">
                <Button type="button" size="sm" variant="outline" loading={busy} onClick={pickUp}>
                  {words("act-pick-up")}
                </Button>
              </div>
            )}
            {offers.write && offered(postHelpdeskConversationMessage) && (
              <Composer
                key={conversation.id}
                opened={opened}
                readTo={readTo}
                onTyping={tellTyping}
              />
            )}
          </>
        )}
      </div>
      <div className="flex min-w-0 flex-col gap-3 max-lg:hidden lg:col-span-8 lg:col-start-5 xl:col-span-3 xl:col-start-auto xl:max-h-(--pane-height) xl:overflow-y-auto">
        <RequesterPanel opened={opened} />
        <TicketFacts opened={opened} team={team} />
        <More acts={more} busy={busy} />
      </div>
      <ActionSheet
        open={sheet}
        onOpenChange={setSheet}
        title={title}
        items={[
          ...(ticket && !closed && offered(updateHelpdeskTicket)
            ? [{ id: "ticket", label: words("change-ticket"), icon: <PageIcon name="edit" /> }]
            : []),
          ...all.map(({ id, label, icon, danger }) => ({
            id,
            label,
            icon: <PageIcon name={icon} />,
            ...(danger && { tone: "danger" as const }),
          })),
        ]}
        onSelect={(id) => {
          setSheet(false);
          if (id === "ticket") tools.open("ticket", opened);
          else all.find((one) => one.id === id)?.run();
        }}
      />
    </>
  );
}
