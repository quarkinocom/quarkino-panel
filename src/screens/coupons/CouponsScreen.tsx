"use client";
import { useTranslations } from "next-intl";

import type { PageParams } from "@/lib/pages/binding";
import { PageFromSpec } from "@/lib/pages/PageFromSpec";

import { binding } from "./binding";
import { config } from "./config";

export function CouponsScreen({
  view,
  editing,
  params,
}: {
  view: "list" | "detail" | "form" | "edit" | "rulebooks" | "rulebook" | "rulebookEdit";
  editing?: boolean;
  params?: PageParams;
}) {
  const t = useTranslations("screens.coupons");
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
