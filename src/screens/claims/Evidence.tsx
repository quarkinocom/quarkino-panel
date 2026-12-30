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
import { BlockCard } from "@/lib/pages/block-card";
import { usePage } from "@/lib/pages/PageProvider";

import { OpenPrivately } from "../media/OpenPrivately";
import type { Claim } from "./claims";

/** The customer's photos. They are private: named and never shown, each opened by its own link. */
export function Evidence({ record: { evidenceAssetIds = [] } }: { record: Claim }) {
  const { words } = usePage().reading;
  return (
    <BlockCard>
      <CardContent>
        {evidenceAssetIds.length === 0 ? (
          <p className="text-theme-sm text-foreground-muted">{words("no-evidence")}</p>
        ) : (
          <ItemGroup separated>
            {evidenceAssetIds.map((id, index) => (
              <Item key={id} className="flex-wrap">
                <ItemContent>
                  <ItemTitle>{words("photo", { number: index + 1 })}</ItemTitle>
                  <ItemDescription>{words("photo-private")}</ItemDescription>
                </ItemContent>
                <ItemActions>
                  <OpenPrivately asset={{ id }} />
                </ItemActions>
              </Item>
            ))}
          </ItemGroup>
        )}
      </CardContent>
    </BlockCard>
  );
}
