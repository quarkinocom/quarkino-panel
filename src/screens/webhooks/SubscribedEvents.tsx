"use client";
import { CardContent } from "@/components/ui/card";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
} from "@/components/ui/item";
import { listWebhookEvents } from "@/lib/api/generated/quarkino-operations";
import type { Answer } from "@/lib/api/shapes";
import { metaLine } from "@/lib/format";
import { BlockCard } from "@/lib/pages/block-card";
import { Chips } from "@/lib/pages/cells";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import { stabilityChip, type EventKind, type Subscription } from "./webhooks";

/** What this subscription hears of, each in the server's own sentence. */
export function SubscribedEvents({ record }: { record: Subscription }) {
  const { reading } = usePage();
  const { words } = reading;
  const { record: kinds } = useRecord<readonly EventKind[]>({
    operation: listWebhookEvents,
    pick: (answer: Answer<"listWebhookEvents">) => answer.events,
  });
  return (
    <BlockCard>
      <CardContent>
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
      </CardContent>
    </BlockCard>
  );
}
