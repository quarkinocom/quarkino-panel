"use client";
import { useTranslations } from "next-intl";

import { PageFromSpec } from "@/lib/pages/PageFromSpec";

import { binding } from "./binding";
import { config } from "./config";

export function FeaturesScreen() {
  const t = useTranslations("screens.features");
  return <PageFromSpec config={config} binding={binding} t={t} view="list" />;
}
