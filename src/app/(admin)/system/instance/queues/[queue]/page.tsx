import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { InstanceScreen } from "@/screens/instance/InstanceScreen";
import { RouteMessages } from "@/i18n/RouteMessages";

type Props = { params: Promise<{ queue: string }> };

const queueOf = async ({ params }: Props) => decodeURIComponent((await params).queue);

export async function generateMetadata(props: Props): Promise<Metadata> {
  const t = await getTranslations("screens.instance");
  return { title: t("views.failed.title", { queue: await queueOf(props) }) };
}

export default async function FailedJobsPage(props: Props) {
  return (
    <RouteMessages namespaces={["screens.instance"]}>
      <InstanceScreen view="failed" params={{ queue: await queueOf(props) }} />
    </RouteMessages>
  );
}
