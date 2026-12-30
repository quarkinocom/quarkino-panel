"use client";
import { useTranslations } from "next-intl";

import type { PageParams } from "@/lib/pages/binding";
import { PageFromSpec } from "@/lib/pages/PageFromSpec";

import { binding } from "./binding";
import { config } from "./config";

export function MembershipPlansScreen({
  view,
  editing,
  params,
}: {
  view: "list" | "memberships" | "plan" | "form" | "edit" | "categories";
  editing?: boolean;
  params?: PageParams;
}) {
  const t = useTranslations("screens.membership-plans");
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
