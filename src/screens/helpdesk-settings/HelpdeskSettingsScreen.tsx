"use client";
import { useTranslations } from "next-intl";

import { listDepartments } from "@/lib/api/generated/quarkino-operations";
import { useSession } from "@/lib/api/react/SessionProvider";
import type { PageParams } from "@/lib/pages/binding";
import { PageFromSpec } from "@/lib/pages/PageFromSpec";

import { binding } from "./binding";
import { config } from "./config";

export function HelpdeskSettingsScreen({
  view,
  editing,
  params,
}: {
  view: "teams" | "team" | "agents" | "widgets" | "widget" | "widgetForm";
  editing?: boolean;
  params?: PageParams;
}) {
  const t = useTranslations("screens.helpdesk-settings");
  const { offers } = useSession();
  // Whoever sets the helpdesk up may have no right to the teams: they start at the widgets.
  const shown = view === "teams" && offers(listDepartments) === "no" ? "widgets" : view;
  return (
    <PageFromSpec
      config={config}
      binding={binding}
      t={t}
      view={shown}
      editing={editing}
      params={params}
    />
  );
}
