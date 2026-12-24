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
  // The form is drawn from what each provider declares; the list needs none of it.
  const read = useProviders(config, view === "form");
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
