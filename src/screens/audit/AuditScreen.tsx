"use client";
import { useTranslations } from "next-intl";

import type { PageParams } from "@/lib/pages/binding";
import { PageFromSpec } from "@/lib/pages/PageFromSpec";

import { binding } from "./binding";
import { config } from "./config";

export function AuditScreen({
  view,
  editing,
  params,
}: {
  view: "list" | "visits" | "visit";
  editing?: boolean;
  params?: PageParams;
}) {
  const t = useTranslations("screens.audit");
  return (
    <PageFromSpec
      config={config}
      binding={binding}
      t={t}
      view={view}
      editing={editing}
      params={params}
    />
  );
}
