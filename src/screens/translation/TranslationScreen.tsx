"use client";
import { useTranslations } from "next-intl";

import type { PageParams } from "@/lib/pages/binding";
import { PageFromSpec } from "@/lib/pages/PageFromSpec";

import { binding } from "./binding";
import { config } from "./config";

export type TranslationView =
  "coverage" | "record" | "review" | "sheet" | "glossary" | "memory" | "run";

export function TranslationScreen({
  view,
  params,
}: {
  view: TranslationView;
  params?: PageParams;
}) {
  const t = useTranslations("screens.translation");
  return <PageFromSpec config={config} binding={binding} t={t} view={view} params={params} />;
}
