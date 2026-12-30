"use client";
import { useTranslations } from "next-intl";

import type { PageParams } from "@/lib/pages/binding";
import { PageFromSpec } from "@/lib/pages/PageFromSpec";

import { binding } from "./binding";
import { config } from "./config";

export function InventoryScreen({
  view,
  editing,
  params,
}: {
  view:
    | "stock"
    | "stockAt"
    | "locations"
    | "unit"
    | "units"
    | "unitForm"
    | "stocktakes"
    | "stocktake"
    | "count"
    | "reasons"
    | "item";
  editing?: boolean;
  params?: PageParams;
}) {
  const t = useTranslations("screens.inventory");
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
