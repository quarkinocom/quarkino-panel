"use client";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import * as React from "react";

import type { PageParams } from "@/lib/pages/binding";
import { PageFromSpec } from "@/lib/pages/PageFromSpec";

import { binding } from "./binding";
import { config } from "./config";
import { LANGUAGE_PARAM } from "./LanguagePicker";

/** The list is of the reader's own language until the address names another. */
export function MessagesScreen({
  view,
  params,
}: {
  view: "list" | "message";
  params?: PageParams;
}) {
  const t = useTranslations("screens.messages");
  const own = useLocale();
  const locale = useSearchParams().get(LANGUAGE_PARAM) ?? own;
  const here = React.useMemo(() => params ?? { locale }, [params, locale]);
  return (
    <PageFromSpec
      config={config}
      binding={binding}
      t={t}
      view={view}
      editing={view === "message"}
      params={here}
    />
  );
}
