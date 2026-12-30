"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import type { PageParams } from "@/lib/pages/binding";
import { PageFromSpec } from "@/lib/pages/PageFromSpec";

import { confirmCustomerVatId } from "@/lib/api/generated/quarkino-operations";
import { useSession } from "@/lib/api/react/SessionProvider";

import { bindingFor } from "./binding";
import { config } from "./config";

export function TaxScreen({
  view,
  editing,
  params,
}: {
  view: "hub" | "rate" | "rateForm" | "zoneForm" | "customer";
  editing?: boolean;
  params?: PageParams;
}) {
  const t = useTranslations("screens.tax");
  const mayExempt = useSession().offers(confirmCustomerVatId) !== "no";
  const binding = React.useMemo(() => bindingFor(mayExempt), [mayExempt]);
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
