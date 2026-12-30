"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { listReports } from "@/lib/api/generated/quarkino-operations";
import { useDetail } from "@/lib/api/react/hooks";
import type { Answer } from "@/lib/api/shapes";
import type { PageParams } from "@/lib/pages/binding";
import { PageFromSpec } from "@/lib/pages/PageFromSpec";
import { resourceOf } from "@/lib/pages/PageProvider";

import { bindingFor } from "./binding";
import { config } from "./config";

export function ReportsScreen({
  view,
  params,
}: {
  view: "list" | "report" | "schedules" | "schedule" | "schedForm" | "schedEdit";
  params?: PageParams;
}) {
  const t = useTranslations("screens.reports");
  // A schedule keeps keys; what its filters are called is the report's own.
  const { data } = useDetail<Answer<"listReports">>(
    resourceOf(config, listReports),
    listReports.path,
    listReports.path,
    { enabled: view === "schedule" },
  );
  const binding = React.useMemo(() => bindingFor(data?.reports ?? []), [data]);
  return <PageFromSpec config={config} binding={binding} t={t} view={view} params={params} />;
}
