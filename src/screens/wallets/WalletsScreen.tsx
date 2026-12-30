"use client";
import { useTranslations } from "next-intl";

import type { PageParams } from "@/lib/pages/binding";
import { PageFromSpec } from "@/lib/pages/PageFromSpec";

import { binding } from "./binding";
import { config } from "./config";

export function WalletsScreen({
  view,
  params,
}: {
  view: "list" | "wallet" | "newWallet";
  params?: PageParams;
}) {
  const t = useTranslations("screens.wallets");
  return <PageFromSpec config={config} binding={binding} t={t} view={view} params={params} />;
}
