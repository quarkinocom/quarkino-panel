"use client";
import { useTranslations } from "next-intl";

import { PageFromSpec } from "@/lib/pages/PageFromSpec";

import { binding } from "./binding";
import { config } from "./config";

export function LanguagesScreen({ view }: { view: "list" }) {
  const t = useTranslations("screens.languages");
  return <PageFromSpec config={config} binding={binding} t={t} view={view} />;
}
