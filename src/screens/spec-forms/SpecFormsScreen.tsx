"use client";
import { useTranslations } from "next-intl";

import type { PageParams } from "@/lib/pages/binding";
import { PageFromSpec } from "@/lib/pages/PageFromSpec";

import { binding } from "./binding";
import { config } from "./config";

export function SpecFormsScreen({
  view,
  editing,
  params,
}: {
  view: "list" | "detail" | "form" | "keyForm";
  editing?: boolean;
  params?: PageParams;
}) {
  const t = useTranslations("screens.spec-forms");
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
