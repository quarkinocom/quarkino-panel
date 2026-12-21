"use client";
import { useTranslations } from "next-intl";

import type { PageParams } from "@/lib/pages/binding";
import { PageFromSpec } from "@/lib/pages/PageFromSpec";

import { binding } from "./binding";
import { config } from "./config";

export type ContentTypesView =
  | "list"
  | "detail"
  | "form"
  | "settings"
  | "saleRules"
  | "fields"
  | "fieldForm"
  | "fieldSets"
  | "fieldSet"
  | "fieldSetForm";

export function ContentTypesScreen({
  view,
  editing,
  params,
}: {
  view: ContentTypesView;
  /** For the two forms that make a thing and change one. */
  editing?: boolean;
  params?: PageParams;
}) {
  const t = useTranslations("screens.content-types");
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
