import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { SpecFormsScreen } from "@/screens/spec-forms/SpecFormsScreen";
import { RouteMessages } from "@/i18n/RouteMessages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.spec-forms");
  return { title: t("words.edit-key") };
}

export default async function Page({
  params,
}: {
  params: Promise<{ id: string; groupId: string; keyId: string }>;
}) {
  const { id, groupId, keyId } = await params;
  return (
    <RouteMessages namespaces={["screens.spec-forms"]}>
      <SpecFormsScreen
        view="keyForm"
        editing
        params={{
          id: decodeURIComponent(id),
          groupId: decodeURIComponent(groupId),
          keyId: decodeURIComponent(keyId),
        }}
      />
    </RouteMessages>
  );
}
