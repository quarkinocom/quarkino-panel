"use client";
import { useTranslations } from "next-intl";

import type { PageParams } from "@/lib/pages/binding";
import { PageFromSpec } from "@/lib/pages/PageFromSpec";

import { binding } from "./binding";
import { config } from "./config";

type View =
  "list" | "detail" | "edit" | "newDraft" | "draft" | "invoices" | "invoice" | "deliveries";

export function OrdersScreen({ view, params }: { view: View; params?: PageParams }) {
  const t = useTranslations("screens.orders");
  return <PageFromSpec config={config} binding={binding} t={t} view={view} params={params} />;
}
