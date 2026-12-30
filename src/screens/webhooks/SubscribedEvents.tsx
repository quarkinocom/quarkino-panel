"use client";
import { Button } from "@/components/ui/button";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
} from "@/components/ui/item";
import {
  listWebhookEvents,
  updateWebhookSubscription,
} from "@/lib/api/generated/quarkino-operations";
import type { Answer } from "@/lib/api/shapes";
import { metaLine } from "@/lib/format";
import { CARD_LINK, SectionCard } from "@/lib/pages/block-card";
import { Chips } from "@/lib/pages/cells";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import { stabilityChip, type EventKind, type Subscription } from "./webhooks";

/** What this subscription hears of, each in the server's own sentence. */
export function SubscribedEvents({ record }: { record: Subscription }) {
  const { offered, reading, tools } = usePage();
  const { words } = reading;
  const { record: kinds } = useRecord<readonly EventKind[]>({
    operation: listWebhookEvents,
    pick: (answer: Answer<"listWebhookEvents">) => answer.events,
  });
  return (
    <SectionCard
      title={words("subscribed")}
      actions={
        offered(updateWebhookSubscription) && (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className={CARD_LINK}
            onClick={() => tools.open("edit", record, record.url)}
          >
            {words("change-events")}
          </Button>
        )
      }
    >
      <ItemGroup separated>
        {record.events.map((key) => {
          const kind = kinds?.find((one) => one.key === key);
          return (
            <Item key={key}>
              <ItemContent>
                <ItemTitle>
                  <bdi dir="ltr" className="font-mono">
                    {key}
                  </bdi>
                </ItemTitle>
                {kinds && (
                  <ItemDescription>
                    {kind
                      ? metaLine(
                          [kind.description, words("since-version", { version: kind.since })],
                          reading,
                        )
                      : words("not-composed")}
                  </ItemDescription>
                )}
              </ItemContent>
              {kind && (
                <ItemActions>
                  <Chips chips={[stabilityChip(kind, reading)]} />
                </ItemActions>
              )}
            </Item>
          );
        })}
      </ItemGroup>
    </SectionCard>
  );
}
