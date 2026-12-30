"use client";
import { useTranslations } from "next-intl";

import type { PageParams } from "@/lib/pages/binding";
import { PageFromSpec } from "@/lib/pages/PageFromSpec";

import { binding } from "./binding";
import { config } from "./config";
import { registerPlaceField } from "./place-field";
import { registerImageField } from "../settings/image-field";

registerImageField();
registerPlaceField();

export function MenusScreen({
  view,
  editing,
  params,
}: {
  view: "list" | "detail" | "form" | "edit";
  editing?: boolean;
  params?: PageParams;
}) {
  const t = useTranslations("screens.menus");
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
