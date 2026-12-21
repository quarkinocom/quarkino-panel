"use client";
import { useTranslations } from "next-intl";

import type { PageParams } from "@/lib/pages/binding";
import { PageFromSpec } from "@/lib/pages/PageFromSpec";

import { binding } from "./binding";
import { config } from "./config";

export type EntriesView = "list" | "trash" | "detail" | "form" | "edit" | "layout" | "versions";

export function EntriesScreen({ view, params }: { view: EntriesView; params?: PageParams }) {
  const t = useTranslations("screens.entries");
  return <PageFromSpec config={config} binding={binding} t={t} view={view} params={params} />;
}
