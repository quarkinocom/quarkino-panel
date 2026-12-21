"use client";
import { useTranslations } from "next-intl";

import type { PageParams } from "@/lib/pages/binding";
import { PageFromSpec } from "@/lib/pages/PageFromSpec";

import { binding } from "./binding";
import { config } from "./config";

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
    | "reminder";
  params?: PageParams;
}) {
  const t = useTranslations("screens.notifications");
  return <PageFromSpec config={config} binding={binding} t={t} view={view} params={params} />;
}
