"use client";
import { useTranslations } from "next-intl";

import type { PageParams } from "@/lib/pages/binding";
import { PageFromSpec } from "@/lib/pages/PageFromSpec";

import { binding } from "./binding";
import { config } from "./config";
import { registerImageField } from "../settings/image-field";

registerImageField();

type View = "list" | "terms" | "detail" | "form" | "edit" | "termForm" | "termEdit";

export function TaxonomiesScreen({
  view,
  editing,
  params,
}: {
  view: View;
  editing?: boolean;
  params?: PageParams;
}) {
  const t = useTranslations("screens.taxonomies");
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
