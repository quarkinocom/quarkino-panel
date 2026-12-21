"use client";
import { useTranslations } from "next-intl";

import type { PageParams } from "@/lib/pages/binding";
import { PageFromSpec } from "@/lib/pages/PageFromSpec";

import { binding } from "./binding";
import { config } from "./config";

export function MediaScreen({
  view,
  params,
}: {
  view: "list" | "detail" | "describe" | "orphans";
  params?: PageParams;
}) {
  const t = useTranslations("screens.media");
  return (
    <PageFromSpec
      config={config}
      binding={binding}
      t={t}
      view={view}
      editing={view === "describe"}
      params={params}
    />
  );
}
