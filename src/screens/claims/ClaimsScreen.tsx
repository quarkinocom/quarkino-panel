"use client";
import { useTranslations } from "next-intl";

import type { PageParams } from "@/lib/pages/binding";
import { PageFromSpec } from "@/lib/pages/PageFromSpec";

import { binding } from "./binding";
import { config } from "./config";

export function ClaimsScreen({
  view,
  params,
}: {
  view: "list" | "detail" | "reasons" | "raise";
  params?: PageParams;
}) {
  const t = useTranslations("screens.claims");
  return <PageFromSpec config={config} binding={binding} t={t} view={view} params={params} />;
}
