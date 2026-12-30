"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import type { PageParams } from "@/lib/pages/binding";
import { PageFromSpec } from "@/lib/pages/PageFromSpec";

import { bindingFor } from "./binding";
import { config } from "./config";
import { useProviders } from "./providers";

export function PaymentMethodsScreen({
  view,
  editing,
  params,
}: {
  view: "list" | "detail" | "form";
  editing?: boolean;
  params?: PageParams;
}) {
  const t = useTranslations("screens.payment-methods");
  // A provider is named by the server alone, so every view reads what they are called.
  const read = useProviders(config);
  const { providers, loading, failed } = read;
  const binding = React.useMemo(
    () => bindingFor({ providers, loading, failed }),
    [providers, loading, failed],
  );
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
