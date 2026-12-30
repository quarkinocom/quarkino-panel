"use client";
import { useTranslations } from "next-intl";

import type { PageParams } from "@/lib/pages/binding";
import { PageFromSpec } from "@/lib/pages/PageFromSpec";
import type { PageConfig } from "@/lib/pages/schema";

import { binding } from "./binding";
import { config } from "./config";
import { TO_BOTS, TO_REMINDERS } from "./notifications";

const { channels } = config.views;
/** The page as it was converted, with the way to the reminders its first list lacks. */
const page: PageConfig =
  channels?.kind === "list"
    ? {
        ...config,
        views: {
          ...config.views,
          channels: { ...channels, actions: [TO_REMINDERS, TO_BOTS, ...(channels.actions ?? [])] },
        },
      }
    : config;

export function NotificationsScreen({
  view,
  params,
}: {
  view:
    | "channels"
    | "channel"
    | "channelNew"
    | "channelEdit"
    | "events"
    | "event"
    | "template"
    | "reminders"
    | "reminder"
    | "deliveries"
    | "bots";
  params?: PageParams;
}) {
  const t = useTranslations("screens.notifications");
  return <PageFromSpec config={page} binding={binding} t={t} view={view} params={params} />;
}
