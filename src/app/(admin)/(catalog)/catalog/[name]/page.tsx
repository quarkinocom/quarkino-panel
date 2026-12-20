import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { CatalogEntryView } from "@/catalog/CatalogEntryView";
import { catalogMeta } from "@/catalog/meta";
import PageBreadcrumb from "@/components/common/PageBreadcrumb";

/** Every entry is a static route: the inventory is known at build time. */
export function generateStaticParams() {
  return catalogMeta.map((entry) => ({ name: entry.name }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ name: string }>;
}): Promise<Metadata> {
  const { name } = await params;
  const entry = catalogMeta.find((item) => item.name === name);
  return { title: entry ? entry.name : name };
}

export default async function CatalogEntryPage({ params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  const entry = catalogMeta.find((item) => item.name === name);
  if (!entry) notFound();

  return (
    <div>
      <PageBreadcrumb pageTitle={entry.name} />
      <CatalogEntryView entry={entry} />
    </div>
  );
}
