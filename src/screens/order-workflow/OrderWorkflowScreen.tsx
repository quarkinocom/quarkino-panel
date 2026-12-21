"use client";
import { useTranslations } from "next-intl";

import { PageFromSpec } from "@/lib/pages/PageFromSpec";

import { binding } from "./binding";
import { config } from "./config";

export function OrderWorkflowScreen({ view }: { view: "graph" | "state" | "transition" }) {
  const t = useTranslations("screens.order-workflow");
  return <PageFromSpec config={config} binding={binding} t={t} view={view} />;
}
