"use client";
import * as React from "react";

import { useToast } from "@/components/ui/toast";
import { isAppError } from "@/lib/api/app-error";
import {
  assignHelpdeskConversation,
  claimHelpdeskConversation,
  convertHelpdeskChatToTicket,
  createHelpdeskBan,
  endHelpdeskChat,
  followHelpdeskConversation,
  markHelpdeskConversationSpam,
  reissueHelpdeskGuestLink,
  releaseHelpdeskConversation,
  transferHelpdeskChat,
  unfollowHelpdeskConversation,
  updateHelpdeskConversation,
} from "@/lib/api/generated/quarkino-operations";
import type { Operation } from "@/lib/api/operations";
import { useSession } from "@/lib/api/react/SessionProvider";
import type { Answer } from "@/lib/api/shapes";
import type { RequestParts } from "@/lib/pages/binding";
import type { PageIconName } from "@/lib/pages/icons";
import { usePage } from "@/lib/pages/PageProvider";

import { headlineOf, LEADS, named, offersOn, type Moved, type Opened } from "./desk";
import { useMe } from "./desk-reads";
import { setDeparture } from "./moved";

export interface Act {
  id: string;
  label: string;
  icon: PageIconName;
  danger?: true;
  run: () => void;
}

/** After a move: says where it went if it left this desk, or reads it again. */
export function useSettled(opened: Opened) {
  const { reading, tools } = usePage();
  return (moved: Moved | null | undefined, team?: string) => {
    if (!moved) return tools.refresh();
    setDeparture({
      headline: headlineOf(opened.conversation, opened.ticket, reading),
      team: named(moved.department?.name, reading) || team || null,
    });
    tools.go("desk");
  };
}

/** What can be done with the open conversation: the ones beside its title, and the rest. */
export function useConversationActs(opened: Opened) {
  const { offered, perform, reading, tools } = usePage();
  const { words } = reading;
  const { can } = useSession();
  const me = useMe();
  const toast = useToast();
  const settled = useSettled(opened);
  const [busy, setBusy] = React.useState(false);
  /** Nothing the server answers says whether they follow it, until they have said so here. */
  const [follows, setFollows] = React.useState<boolean | null>(null);
  const { conversation, ticket } = opened;
  const params = { id: conversation.id };
  const offers = offersOn(opened, me, can(LEADS));

  const call = async (
    operation: Operation,
    said: string,
    parts: RequestParts = {},
    after?: (answer: unknown) => void,
  ) => {
    setBusy(true);
    try {
      const answer = await perform(operation, { params, ...parts });
      toast({ title: words(said), variant: "success" });
      after?.(answer);
    } catch (error) {
      if (!isAppError(error)) throw error;
      if (error.key === "helpdesk.over_capacity")
        tools.open("overCapacity", { reason: error.message });
      else toast({ title: error.message, variant: "error", requestId: error.requestId });
      // Somebody was faster, or it has moved on: what is drawn is out of date.
      if (error.status === 409) tools.refresh();
    } finally {
      setBusy(false);
    }
  };

  const act = (
    when: boolean,
    operation: Operation,
    id: string,
    icon: PageIconName,
    run: () => void,
    danger?: true,
  ): Act[] =>
    when && offered(operation)
      ? [{ id, label: words(`act-${id}`), icon, run, ...(danger && { danger }) }]
      : [];
  const opens = (dialog: string) => () =>
    tools.open(dialog, opened, headlineOf(conversation, ticket, reading));

  const pickUp = () => void call(claimHelpdeskConversation, "picked-up");
  const head = [
    ...act(offers.transfer, transferHelpdeskChat, "transfer", "transfer", opens("transfer")),
    ...act(offers.end, endHelpdeskChat, "end", "x", opens("end")),
    ...act(
      can(LEADS) && conversation.isOpen && !offers.transfer,
      assignHelpdeskConversation,
      "assign",
      "user",
      opens("assign"),
    ),
  ];
  const more = [
    ...act(offers.convert, convertHelpdeskChatToTicket, "convert", "ticket", opens("convert")),
    ...act(
      can(LEADS) && conversation.isOpen && offers.transfer,
      assignHelpdeskConversation,
      "assign",
      "user",
      opens("assign"),
    ),
    ...act(
      follows !== true,
      followHelpdeskConversation,
      "follow",
      "bell",
      () => void call(followHelpdeskConversation, "followed", {}, () => setFollows(true)),
    ),
    ...act(
      follows !== false,
      unfollowHelpdeskConversation,
      "unfollow",
      "bell",
      () => void call(unfollowHelpdeskConversation, "unfollowed", {}, () => setFollows(false)),
    ),
    ...act(true, updateHelpdeskConversation, "tags", "tags", opens("tags")),
    ...act(
      offers.release,
      releaseHelpdeskConversation,
      "release",
      "undo",
      () =>
        void call(releaseHelpdeskConversation, "released", { leaves: true }, (answer) =>
          settled((answer as Answer<"releaseHelpdeskConversation">).moved),
        ),
    ),
    ...act(offers.guestLink, reissueHelpdeskGuestLink, "guest-link", "link", opens("guestLink")),
    ...(conversation.isSpam
      ? act(
          true,
          markHelpdeskConversationSpam,
          "not-spam",
          "flag",
          () => void call(markHelpdeskConversationSpam, "spam-off", { body: { isSpam: false } }),
        )
      : act(true, markHelpdeskConversationSpam, "spam", "flag", opens("spam"))),
    ...act(offers.ban, createHelpdeskBan, "ban", "ban", opens("ban"), true),
  ];
  return {
    busy,
    head,
    more,
    offers,
    pickUp: offers.pickUp && offered(claimHelpdeskConversation) ? pickUp : null,
  };
}
