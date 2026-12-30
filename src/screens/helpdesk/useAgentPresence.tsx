"use client";
import { Headset } from "lucide-react";
import { useTranslations } from "next-intl";
import * as React from "react";

import type { Presence } from "@/components/header/UserDropdown";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useToast } from "@/components/ui/toast";
import { isAppError } from "@/lib/api/app-error";
import {
  getHelpdeskMe,
  postHelpdeskMeHeartbeat,
  putHelpdeskMeStatus,
} from "@/lib/api/generated/quarkino-operations";
import { useApi, useDetail } from "@/lib/api/react/hooks";
import { useSession } from "@/lib/api/react/SessionProvider";
import type { Answer } from "@/lib/api/shapes";
import { cn } from "@/lib/cn";
import { useMenuKeys } from "@/lib/navigation/NavigationProvider";

type Me = Answer<"getHelpdeskMe">;
type Status = Me["agent"]["status"];

const DESK = "engagement.helpdesk";
const STATUSES = ["ONLINE", "AWAY", "OFFLINE"] as const satisfies readonly Status[];
const DOT = { success: "bg-success", warning: "bg-warning", neutral: "bg-foreground-subtle" };

/**
 * Tells the helpdesk that a page of the panel is open. Two tabs beat for one operator,
 * and the later is told to wait: it does, and says nothing of it.
 */
function useHeartbeat(seconds: number | undefined) {
  const api = useApi();
  React.useEffect(() => {
    if (!seconds) return;
    let notBefore = 0;
    const beat = () => {
      if (Date.now() < notBefore) return;
      api
        .request({ method: postHelpdeskMeHeartbeat.method, path: postHelpdeskMeHeartbeat.path })
        .catch((error: unknown) => {
          // Anything else is over by the next beat, or the session is.
          if (isAppError(error) && error.retryAfterSeconds)
            notBefore = Date.now() + error.retryAfterSeconds * 1000;
        });
    };
    beat();
    const timer = setInterval(beat, seconds * 1000);
    return () => clearInterval(timer);
  }, [api, seconds]);
}

/**
 * Whether the helpdesk may hand this operator a conversation, for the header of every
 * page. Nothing where the menu has no desk, or for whoever works no queue.
 */
export function useAgentPresence(): (Presence & { control: React.ReactNode }) | undefined {
  const t = useTranslations("agent-status");
  const api = useApi();
  const toast = useToast();
  const { offers } = useSession();
  const works = Boolean(
    useMenuKeys()?.has(DESK) &&
    offers(getHelpdeskMe) !== "no" &&
    offers(putHelpdeskMeStatus) !== "no",
  );
  const { data, refetch } = useDetail<Me>(
    "agent-status",
    getHelpdeskMe.path,
    getHelpdeskMe.path,
    // Its load moves with the desk's work, wherever that is done.
    { enabled: works, refetchInterval: 30_000 },
  );
  const [setting, setSetting] = React.useState<Status | null>(null);
  const agent = works ? data?.agent : undefined;
  useHeartbeat(agent?.heartbeat.intervalSeconds);
  if (!agent) return undefined;

  const status = setting ?? agent.status;
  const connecting = status === "ONLINE" && !agent.available;
  const tone =
    status === "ONLINE" && !connecting ? "success" : status === "OFFLINE" ? "neutral" : "warning";
  const said = t(connecting ? "connecting" : status);
  const { load, limit, limitSource } = agent.chat;
  const label = t("trigger", { status: said, load: t("load-words", { load, limit }) });

  const change = async (next: Status) => {
    setSetting(next);
    try {
      await api.request({
        method: putHelpdeskMeStatus.method,
        path: putHelpdeskMeStatus.path,
        body: { status: next },
      });
      await refetch();
    } catch (error) {
      if (!isAppError(error)) throw error;
      toast({ title: error.message, variant: "error", requestId: error.requestId });
    } finally {
      setSetting(null);
    }
  };

  const menu = (
    <>
      <DropdownMenuLabel>{t("status")}</DropdownMenuLabel>
      <DropdownMenuRadioGroup value={status} onValueChange={(next) => void change(next as Status)}>
        {STATUSES.map((one) => (
          <DropdownMenuRadioItem key={one} value={one}>
            {t(one)}
          </DropdownMenuRadioItem>
        ))}
      </DropdownMenuRadioGroup>
      <p className="text-theme-xs text-foreground-muted px-3 py-2">
        {t("load-words", { load, limit })}
        {" · "}
        {t(`limit-${limitSource}`)}
        <span className="mt-1 block">{t("away-keeps")}</span>
      </p>
    </>
  );
  const control = (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" size="sm" variant="outline" aria-label={label}>
          <Headset aria-hidden="true" className="size-4" />
          <span aria-hidden="true" className={cn("size-2 rounded-full", DOT[tone])} />
          <span className="max-xl:sr-only">{said}</span>
          <span className="tabular-nums">{t("load", { load, limit })}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-65 p-3">{menu}</DropdownMenuContent>
    </DropdownMenu>
  );
  return { label, tone, menu, control };
}
