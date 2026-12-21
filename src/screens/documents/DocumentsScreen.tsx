"use client";
import { useTranslations } from "next-intl";

import type { PageParams } from "@/lib/pages/binding";
import { PageFromSpec } from "@/lib/pages/PageFromSpec";

import { binding } from "./binding";
import { config } from "./config";

export function DocumentsScreen({
  view,
  params,
}: {
  view: "list" | "detail" | "newVersion" | "version";
  params?: PageParams;
}) {
  const t = useTranslations("screens.documents");
  return (
    <PageFromSpec
      config={config}
      binding={binding}
      t={t}
      view={view}
      editing={view === "version"}
      params={params}
    />
  );
}
