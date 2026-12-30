"use client";
import dynamic from "next/dynamic";
import type * as React from "react";

import type { Presence } from "@/components/header/UserDropdown";
import { getHelpdeskMe, putHelpdeskMeStatus } from "@/lib/api/generated/quarkino-operations";
import { useSession } from "@/lib/api/react/SessionProvider";
import { useMenuKeys } from "@/lib/navigation/NavigationProvider";

const DESK = "engagement.helpdesk";

/** Loaded only for whoever works a queue: every page of the panel would carry it otherwise. */
const PresenceControl = dynamic(() =>
  import("./agent-presence").then((module) => module.PresenceControl),
);
const PresenceDot = dynamic(() => import("./agent-presence").then((module) => module.PresenceDot));
const PresenceMenu = dynamic(() =>
  import("./agent-presence").then((module) => module.PresenceMenu),
);

/**
 * Whether the helpdesk may hand this operator a conversation, for the header of every
 * page. Nothing where the menu has no desk, or for whoever works no queue.
 */
export function useAgentPresence(): (Presence & { control: React.ReactNode }) | undefined {
  const { offers } = useSession();
  const works =
    useMenuKeys()?.has(DESK) &&
    offers(getHelpdeskMe) !== "no" &&
    offers(putHelpdeskMeStatus) !== "no";
  if (!works) return undefined;
  return { dot: <PresenceDot />, menu: <PresenceMenu />, control: <PresenceControl /> };
}
