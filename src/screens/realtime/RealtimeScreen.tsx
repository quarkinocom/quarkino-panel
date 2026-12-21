"use client";
import { useTranslations } from "next-intl";

import { PageFromSpec } from "@/lib/pages/PageFromSpec";

import { binding } from "./binding";
import { config } from "./config";

export function RealtimeScreen({ view }: { view: "overview" }) {
  const t = useTranslations("screens.realtime");
  return <PageFromSpec config={config} binding={binding} t={t} view={view} />;
}
