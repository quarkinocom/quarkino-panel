"use client";
import { useTranslations } from "next-intl";

import { CardContent } from "@/components/ui/card";
import { FactList } from "@/components/ui/fact-list";
import { identifierProps } from "@/lib/format";
import { usePage } from "@/lib/pages/PageProvider";
import { BlockCard } from "@/lib/pages/block-card";

import type { NotificationEvent } from "./notifications";

/**
 * What an event is part of. The server names the group by its key alone here
 * (its own name for it is only in the list of events, and in English), so the
 * panel says the groups it knows in the reader's language, from the words the
 * account page's notification settings use too. One it does not know keeps its
 * key, written as one.
 */
export function EventAbout({ record }: { record: NotificationEvent }) {
  const { t } = usePage();
  const tGroups = useTranslations("screens.notification-groups");
  const tPages = useTranslations("pages");
  const identifier = identifierProps();
  const { group } = record;
  const known = group ? tGroups.has(`${group}.label`) : false;
  return (
    <BlockCard>
      <CardContent>
        <FactList
          items={[
            {
              id: "group",
              label: t("views.event.tabs.routes.side.about.rows.group.label"),
              value: !group ? undefined : known ? (
                tGroups(`${group}.label`)
              ) : (
                <code dir={identifier.dir} className="wrap-anywhere">
                  {group}
                </code>
              ),
              missingReason: tPages("not-set"),
            },
          ]}
        />
      </CardContent>
    </BlockCard>
  );
}
