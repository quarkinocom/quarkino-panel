"use client";
import { useTranslations } from "next-intl";

import type { PageParams } from "@/lib/pages/binding";
import { PageFromSpec } from "@/lib/pages/PageFromSpec";

import { binding } from "./binding";
import { config } from "./config";

export type LinksView =
  | "redirects"
  | "redirect"
  | "redirectForm"
  | "redirectEdit"
  | "notFound"
  | "checks"
  | "check"
  | "shortLinks"
  | "shortLink"
  | "shortLinkForm"
  | "shortLinkEdit";

export function LinksScreen({ view, params }: { view: LinksView; params?: PageParams }) {
  const t = useTranslations("screens.links");
  return (
    <PageFromSpec
      config={config}
      binding={binding}
      t={t}
      view={view}
      editing={view === "redirectEdit" || view === "shortLinkEdit"}
      params={params}
    />
  );
}
