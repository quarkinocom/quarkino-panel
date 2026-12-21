"use client";
import { useTranslations } from "next-intl";

import { PageFromSpec } from "@/lib/pages/PageFromSpec";

import { binding } from "./binding";
import { config } from "./config";

export function SettingsScreen({ view }: { view: "page" | "keys" }) {
  const t = useTranslations("screens.settings");
  return <PageFromSpec config={config} binding={binding} t={t} view={view} />;
}
