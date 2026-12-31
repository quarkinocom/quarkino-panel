"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import type { PageParams } from "@/lib/pages/binding";
import { PageFromSpec } from "@/lib/pages/PageFromSpec";
import type { PageConfig } from "@/lib/pages/schema";

import { useAdapters } from "./adapters";
import { bindingFor } from "./binding";
import { config } from "./config";

/** Without the design's way back, which is one record's page and here would have no record. */
const page: PageConfig = {
  ...config,
  views: Object.fromEntries(
    Object.entries(config.views).map(([id, view]) => [id, { ...view, back: undefined }]),
  ),
};

export function PlatformScreen({
  view,
  params,
}: {
  view: "record" | "labels" | "history" | "vendors";
  params?: PageParams;
}) {
  const t = useTranslations("screens.platform");
  const { adapters, currency, loading, failed } = useAdapters(page, view === "vendors");
  const binding = React.useMemo(
    () => bindingFor({ adapters, currency, loading, failed }),
    [adapters, currency, loading, failed],
  );
  return <PageFromSpec config={page} binding={binding} t={t} view={view} params={params} />;
}
