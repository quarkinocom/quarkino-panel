"use client";
import Link from "next/link";
import * as React from "react";

import { CardContent } from "@/components/ui/card";
import { Item, ItemContent, ItemGroup, ItemTitle } from "@/components/ui/item";
import { SkeletonText } from "@/components/ui/skeleton";
import { listExportSchedules } from "@/lib/api/generated/quarkino-operations";
import type { Answer, Row } from "@/lib/api/shapes";
import type { RecordSource } from "@/lib/pages/binding";
import { BlockCard } from "@/lib/pages/block-card";
import { ReadFailure } from "@/lib/pages/blocks";
import { Chips } from "@/lib/pages/cells";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import { RecordHistory } from "../audit/RecordHistory";

type Destination = Row<"listExportDestinations", "destinations">;

const everySchedule: RecordSource<readonly Row<"listExportSchedules", "schedules">[]> = {
  operation: listExportSchedules,
  pick: (answer: Answer<"listExportSchedules">) => answer.schedules ?? [],
};

/** What delivers here, of the schedules this person may see. */
export function SchedulesHere({ record: { id } }: { record: Destination }) {
  const { offered, reading } = usePage();
  const { words } = reading;
  const readable = offered(listExportSchedules);
  const { record, error, refetch } = useRecord(readable ? everySchedule : undefined);
  const here = record?.filter(({ destination }) => destination?.id === id);
  const said = (body: string) => <p className="text-theme-sm text-foreground-muted">{body}</p>;
  return (
    <BlockCard>
      <CardContent>
        {!readable ? (
          said(words("schedules-hidden"))
        ) : error && !here ? (
          <ReadFailure error={error} onRetry={() => void refetch()} />
        ) : !here ? (
          <SkeletonText lines={3} />
        ) : here.length === 0 ? (
          said(words("no-schedules"))
        ) : (
          <ItemGroup>
            {here.map((one) => (
              <Item key={one.id} size="sm">
                <ItemContent>
                  <ItemTitle>
                    <Link
                      href={`/data/exports/schedules/${encodeURIComponent(one.id!)}`}
                      className="hover:underline"
                    >
                      <bdi>{one.name}</bdi>
                    </Link>
                  </ItemTitle>
                </ItemContent>
                <Chips
                  chips={[
                    {
                      label: words(one.isEnabled ? "on" : "off"),
                      tone: one.isEnabled ? "success" : "neutral",
                    },
                  ]}
                />
              </Item>
            ))}
          </ItemGroup>
        )}
      </CardContent>
    </BlockCard>
  );
}

export const DestinationHistory = ({ record: { id } }: { record: Destination }) => (
  <RecordHistory targetType="export_destination" targetId={id!} />
);
