"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import type { PageParams } from "@/lib/pages/binding";
import { PageFromSpec } from "@/lib/pages/PageFromSpec";

import { bindingFor } from "./binding";
import { config } from "./config";
import { useExporters } from "./exporters";

export function ExportsScreen({
  view,
  editing,
  params,
}: {
  view: "jobs" | "new" | "job" | "dlPreparing" | "presets" | "schedules" | "schedule" | "schedForm";
  editing?: boolean;
  params?: PageParams;
}) {
  const t = useTranslations("screens.exports");
  // A schedule keeps keys; what its columns and filters are called is the list's own.
  const exporters = useExporters(view === "schedule");
  const binding = React.useMemo(() => bindingFor(exporters), [exporters]);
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
