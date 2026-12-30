"use client";
import { CardContent } from "@/components/ui/card";
import { Item, ItemContent, ItemDescription, ItemGroup, ItemTitle } from "@/components/ui/item";
import { BlockCard } from "@/lib/pages/block-card";
import { usePage } from "@/lib/pages/PageProvider";

import type { Run } from "./translation";

/** The entries a run did not touch, each with why. */
export function LeftOut({ record: { skipped } }: { record: Run }) {
  const { words } = usePage().reading;
  return (
    <BlockCard>
      {skipped.length === 0 ? (
        <CardContent>
          <p className="text-theme-sm text-foreground-muted">{words("none-left")}</p>
        </CardContent>
      ) : (
        <ItemGroup separated>
          {skipped.map(({ entryId, reason }) => (
            <Item key={entryId}>
              <ItemContent>
                <ItemTitle>
                  <bdi>{entryId}</bdi>
                </ItemTitle>
                <ItemDescription>{words(`left.${reason}`)}</ItemDescription>
              </ItemContent>
            </Item>
          ))}
        </ItemGroup>
      )}
    </BlockCard>
  );
}
