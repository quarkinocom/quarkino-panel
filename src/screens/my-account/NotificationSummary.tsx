"use client";
import * as React from "react";

import { CardContent } from "@/components/ui/card";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
} from "@/components/ui/item";
import { SkeletonText } from "@/components/ui/skeleton";
import { listMyNotificationPreferences } from "@/lib/api/generated/quarkino-operations";
import type { Answer } from "@/lib/api/shapes";
import type { Chip } from "@/lib/pages/binding";
import { Chips } from "@/lib/pages/cells";
import { ReadFailure } from "@/lib/pages/blocks";
import { usePage, useRecord } from "@/lib/pages/PageProvider";
import { BlockCard } from "@/lib/pages/block-card";

type Settings = Answer<"listMyNotificationPreferences">;

/** What reaches the operator now. Changing it is a page of its own. */
export function NotificationSummary() {
  const { reading } = usePage();
  const { words } = reading;
  const { record, error, refetch } = useRecord<Settings>({
    operation: listMyNotificationPreferences,
  });

  if (!record) {
    return error ? (
      <ReadFailure error={error} onRetry={() => void refetch()} />
    ) : (
      <SkeletonText lines={5} />
    );
  }
  return (
    <BlockCard ruled>
      <CardContent>
        <ItemGroup separated>
          {record.groups.map((group) => {
            const chips = group.channels
              .filter((channel) => channel.enabled)
              .map((channel): Chip => ({
                tone: "info",
                label:
                  channel.cadence && channel.cadence !== "realtime"
                    ? `${words(`channel.${channel.channelKind}`)} · ${words(`cadence.${channel.cadence}`)}`
                    : words(`channel.${channel.channelKind}`),
              }));
            return (
              <Item key={group.key} className="flex-wrap">
                <ItemContent className="min-w-40">
                  <ItemTitle>
                    <bdi>{group.label}</bdi>
                  </ItemTitle>
                  <ItemDescription dir="auto">{group.description}</ItemDescription>
                </ItemContent>
                <ItemActions>
                  <Chips
                    chips={chips.length > 0 ? chips : [{ tone: "neutral", label: words("off") }]}
                  />
                </ItemActions>
              </Item>
            );
          })}
        </ItemGroup>
      </CardContent>
    </BlockCard>
  );
}
