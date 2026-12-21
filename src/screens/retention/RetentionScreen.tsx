"use client";
import { useTranslations } from "next-intl";

import { PageFromSpec } from "@/lib/pages/PageFromSpec";

import { binding } from "./binding";
import { config } from "./config";

export function RetentionScreen({ view }: { view: "report" | "dry" }) {
  const t = useTranslations("screens.retention");
  return <PageFromSpec config={config} binding={binding} t={t} view={view} />;
}
