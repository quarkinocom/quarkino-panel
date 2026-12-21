"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import type { PageParams } from "@/lib/pages/binding";
import { PageFromSpec } from "@/lib/pages/PageFromSpec";

import { bindingFor } from "./binding";
import { config } from "./config";

type View = "list" | "detail" | "form" | "edit" | "termForm" | "termEdit";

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
  // A term's form reads the term out of its taxonomy, so it must know which one.
  const termId = params?.termId;
  const binding = React.useMemo(() => bindingFor(termId), [termId]);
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
