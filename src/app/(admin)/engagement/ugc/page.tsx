import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { UgcReportedScreen } from "@/screens/ugc-reported/UgcReportedScreen";
import { UgcScreen } from "@/screens/ugc/UgcScreen";

type Search = Promise<Record<string, string | string[] | undefined>>;

/** The sidebar's reported item is this route asked for the reported posts. */
const onlyReported = async (searchParams: Search) => (await searchParams).reportedOnly === "true";

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Search;
}): Promise<Metadata> {
  const t = await getTranslations(
    (await onlyReported(searchParams)) ? "screens.ugc-reported" : "screens.ugc",
  );
  return { title: t("title") };
}

export default async function Page({ searchParams }: { searchParams: Search }) {
  return (await onlyReported(searchParams)) ? (
    <UgcReportedScreen view="list" />
  ) : (
    <UgcScreen view="list" />
  );
}
