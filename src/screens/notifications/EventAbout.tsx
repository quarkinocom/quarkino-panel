"use client";
import { useTranslations } from "next-intl";

import { CardContent } from "@/components/ui/card";
import { FactList } from "@/components/ui/fact-list";
import { BlockCard } from "@/lib/pages/block-card";
import { usePage } from "@/lib/pages/PageProvider";

import type { NotificationEvent } from "./notifications";

/** What an event is part of, by the core's own name for its group. */
export function EventAbout({ record: { groupLabel } }: { record: NotificationEvent }) {
  const { t } = usePage();
  const tPages = useTranslations("pages");
  return (
    <BlockCard>
      <CardContent>
        <FactList
          items={[
            {
              id: "group",
              label: t("views.event.tabs.routes.side.about.rows.group.label"),
              value: groupLabel,
              missingReason: tPages("not-set"),
            },
          ]}
        />
      </CardContent>
    </BlockCard>
  );
}
