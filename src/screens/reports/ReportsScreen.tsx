"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import type { PageParams } from "@/lib/pages/binding";
import { PageFromSpec } from "@/lib/pages/PageFromSpec";

import { binding } from "./binding";
import { config } from "./config";

export function ReportsScreen({
  view,
  params,
}: {
  view: "list" | "report" | "schedules" | "schedule" | "schedForm" | "schedEdit";
  params?: PageParams;
}) {
  const t = useTranslations("screens.reports");
  return <PageFromSpec config={config} binding={binding} t={t} view={view} params={params} />;
}
