"use client";
import { useTranslations } from "next-intl";

import type { PageParams } from "@/lib/pages/binding";
import { PageFromSpec } from "@/lib/pages/PageFromSpec";

import { binding } from "./binding";
import { config } from "./config";

export function WebhooksScreen({
  view,
  params,
}: {
  view: "list" | "detail" | "form" | "events";
  params?: PageParams;
}) {
  const t = useTranslations("screens.webhooks");
  return <PageFromSpec config={config} binding={binding} t={t} view={view} params={params} />;
}
