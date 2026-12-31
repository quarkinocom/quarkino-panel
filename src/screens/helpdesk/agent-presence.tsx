"use client";
import { Headset } from "lucide-react";
import { useTranslations } from "next-intl";
import * as React from "react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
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
import { useStepUpRun } from "@/lib/api/react/step-up";
import type { Answer } from "@/lib/api/shapes";
import { cn } from "@/lib/cn";

type Me = Answer<"getHelpdeskMe">;
type Status = Me["agent"]["status"];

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

/** The operator as the helpdesk has them: one read, whichever of the parts below asks. */
function useStanding() {
  const t = useTranslations("agent-status");
  const { data, refetch } = useDetail<Me>(
    "agent-status",
    getHelpdeskMe.path,
    getHelpdeskMe.path,
    // Its load moves with the desk's work, wherever that is done.
    { refetchInterval: 30_000 },
  );
  const agent = data?.agent;
  if (!agent) return undefined;
  const { status, available } = agent;
  const connecting = status === "ONLINE" && !available;
  const tone: keyof typeof DOT =
    status === "OFFLINE" ? "neutral" : status === "ONLINE" && !connecting ? "success" : "warning";
  const { load, limit } = agent.chat;
  const said = t(connecting ? "connecting" : status);
  const label = t("trigger", { status: said, load: t("load-words", { load, limit }) });
  return { agent, refetch, said, tone, label };
}

/** Beside the operator's picture on a phone, where the header has no room for the switch. */
export function PresenceDot() {
  const standing = useStanding();
  if (!standing) return null;
  return (
    <span className="lg:hidden">
      <span
        aria-hidden="true"
        className={cn(
          "border-surface absolute end-1 bottom-1 size-3 rounded-full border-2",
          DOT[standing.tone],
        )}
      />
      <span className="sr-only"> {standing.label}</span>
    </span>
  );
}

function StatusChoice() {
  const t = useTranslations("agent-status");
  const api = useApi();
  const withStepUp = useStepUpRun();
  const toast = useToast();
  const standing = useStanding();
  const [setting, setSetting] = React.useState<Status | null>(null);
  if (!standing) return null;
  const { agent, refetch } = standing;
  const { load, limit, limitSource } = agent.chat;

  const change = async (next: Status) => {
    setSetting(next);
    try {
      await withStepUp(() =>
        api.request({
          method: putHelpdeskMeStatus.method,
          path: putHelpdeskMeStatus.path,
          body: { status: next },
        }),
      );
      await refetch();
    } catch (error) {
      if (!isAppError(error)) throw error;
      toast({ title: error.message, variant: "error", requestId: error.requestId });
    } finally {
      setSetting(null);
    }
  };
  return (
    <>
      <DropdownMenuLabel>{t("status")}</DropdownMenuLabel>
      <DropdownMenuRadioGroup
        value={setting ?? agent.status}
        onValueChange={(next) => void change(next as Status)}
      >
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
}

/** The same choice in the account menu, below `lg`. */
export function PresenceMenu() {
  return (
    <div className="mt-3 lg:hidden">
      <StatusChoice />
      <DropdownMenuSeparator />
    </div>
  );
}

/** The header's own switch. It is on every page, so it is also what says the page is open. */
export function PresenceControl() {
  const t = useTranslations("agent-status");
  const standing = useStanding();
  useHeartbeat(standing?.agent.heartbeat.intervalSeconds);
  if (!standing) return null;
  const { agent, said, tone } = standing;
  const { load, limit } = agent.chat;
  return (
    <div className="contents max-lg:hidden">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button type="button" size="sm" variant="outline">
            <Headset aria-hidden="true" className="size-4" />
            <span aria-hidden="true" className={cn("size-2 rounded-full", DOT[tone])} />
            {/* The name is what is seen, with what it is about before it. */}
            <span className="sr-only">{t("status")}:</span>{" "}
            <span className="max-xl:sr-only">{said}</span>{" "}
            <span className="tabular-nums">{t("load", { load, limit })}</span>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent className="w-65 p-3">
          <StatusChoice />
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
