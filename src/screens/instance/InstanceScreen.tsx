"use client";
import { useTranslations } from "next-intl";

import type { PageParams } from "@/lib/pages/binding";
import { PageFromSpec } from "@/lib/pages/PageFromSpec";

import { binding } from "./binding";
import { config } from "./config";

export function InstanceScreen({
  view,
  params,
}: {
  view: "overview" | "failed";
  params?: PageParams;
}) {
  const t = useTranslations("screens.instance");
  return <PageFromSpec config={config} binding={binding} t={t} view={view} params={params} />;
}
