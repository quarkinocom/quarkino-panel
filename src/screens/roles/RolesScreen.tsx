"use client";
import { useTranslations } from "next-intl";

import type { PageParams } from "@/lib/pages/binding";
import { PageFromSpec } from "@/lib/pages/PageFromSpec";

import { binding } from "./binding";
import { config } from "./config";

export function RolesScreen({
  view,
  params,
}: {
  view: "list" | "detail" | "grants" | "form" | "edit" | "matrix" | "catalog";
  params?: PageParams;
}) {
  const t = useTranslations("screens.roles");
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
