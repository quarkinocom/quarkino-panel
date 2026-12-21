"use client";
import { Heading } from "@/components/ui/heading-level";
import { Item, ItemContent, ItemDescription, ItemGroup, ItemTitle } from "@/components/ui/item";
import { usePage } from "@/lib/pages/PageProvider";

import type { Uncovered as Entry } from "./retention";

/** What the report cannot see. The server says it, and it is read before any total. */
export function Uncovered({ entries }: { entries: readonly Entry[] }) {
  const { words } = usePage().reading;
  return (
    <section className="flex min-w-0 flex-col gap-3">
      <Heading className="text-foreground text-lg font-semibold">{words("not-covered")}</Heading>
      {entries.length === 0 ? (
        <p className="text-theme-sm text-foreground-muted">{words("nothing-uncovered")}</p>
      ) : (
        <ItemGroup separated>
          {entries.map((entry) => (
            <Item key={entry.key}>
              <ItemContent>
                <ItemTitle>{entry.title}</ItemTitle>
                <ItemDescription>{entry.detail}</ItemDescription>
              </ItemContent>
            </Item>
          ))}
        </ItemGroup>
      )}
    </section>
  );
}
