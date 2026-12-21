"use client";
import { useTranslations } from "next-intl";

import type { PageParams } from "@/lib/pages/binding";
import { PageFromSpec } from "@/lib/pages/PageFromSpec";

import { binding } from "./binding";
import { config } from "./config";

export function DivisionsScreen({
  view,
  params,
}: {
  view: "tree" | "search" | "detail" | "form" | "edit";
  params?: PageParams;
}) {
  const t = useTranslations("screens.divisions");
  return (
    <PageFromSpec
      config={config}
      binding={binding}
      t={t}
      view={view}
      editing={view === "edit"}
      params={params}
    />
  );
}
