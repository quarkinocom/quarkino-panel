"use client";
import { Item, ItemContent, ItemDescription, ItemGroup, ItemTitle } from "@/components/ui/item";
import { SectionCard } from "@/lib/pages/block-card";
import { usePage } from "@/lib/pages/PageProvider";

import type { Uncovered as Entry } from "./retention";

/** What the report cannot see. The server says it, and it is read before any total. */
export function Uncovered({ entries }: { entries: readonly Entry[] }) {
  const { words } = usePage().reading;
  return (
    <SectionCard title={words("not-covered")} ruled>
      {entries.length === 0 ? (
        <p className="text-theme-sm text-foreground-muted">{words("nothing-uncovered")}</p>
      ) : (
        <ItemGroup separated>
          {entries.map((entry) => (
            <Item key={entry.key}>
              <ItemContent>
                {/* The server's words, each in its own direction. */}
                <ItemTitle>
                  <bdi>{entry.title}</bdi>
                </ItemTitle>
                <ItemDescription dir="auto">{entry.detail}</ItemDescription>
              </ItemContent>
            </Item>
          ))}
        </ItemGroup>
      )}
    </SectionCard>
  );
}
