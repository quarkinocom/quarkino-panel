"use client";
import { useTranslations } from "next-intl";

import type { PageParams } from "@/lib/pages/binding";
import { PageFromSpec } from "@/lib/pages/PageFromSpec";

import { binding } from "./binding";
import { config } from "./config";

export function ShippingScreen({
  view,
  editing,
  params,
}: {
  view: "hub" | "method" | "methodForm" | "giftForm" | "zoneForm" | "carrier" | "carrierForm";
  editing?: boolean;
  params?: PageParams;
}) {
  const t = useTranslations("screens.shipping");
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
