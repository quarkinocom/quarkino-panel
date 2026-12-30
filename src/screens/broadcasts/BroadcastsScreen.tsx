"use client";
import { useTranslations } from "next-intl";

import type { PageParams } from "@/lib/pages/binding";
import { PageFromSpec } from "@/lib/pages/PageFromSpec";

import { binding } from "./binding";
import { config } from "./config";
import { registerImageField } from "../settings/image-field";

registerImageField();

export function BroadcastsScreen({
  view,
  editing,
  params,
}: {
  view: "list" | "detail" | "form";
  editing?: boolean;
  params?: PageParams;
}) {
  const t = useTranslations("screens.broadcasts");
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
