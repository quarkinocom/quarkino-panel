"use client";
import { useTranslations } from "next-intl";

import type { PageParams } from "@/lib/pages/binding";
import { PageFromSpec } from "@/lib/pages/PageFromSpec";

import { binding } from "./binding";
import { config } from "./config";

export function TaxScreen({
  view,
  editing,
  params,
}: {
  view: "hub" | "rate" | "rateForm" | "zoneForm" | "customer";
  editing?: boolean;
  params?: PageParams;
}) {
  const t = useTranslations("screens.tax");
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
