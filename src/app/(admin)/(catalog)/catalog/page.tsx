import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { CatalogIndex } from "@/catalog/CatalogIndex";
import PageBreadcrumb from "@/components/common/PageBreadcrumb";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("page-title");
  return { title: t("catalog") };
}

export default async function CatalogPage() {
  const t = await getTranslations("page-title");
  return (
    <div>
      <PageBreadcrumb pageTitle={t("catalog")} />
      <CatalogIndex />
    </div>
  );
}
