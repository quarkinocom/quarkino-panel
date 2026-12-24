"use client";
import { CardContent } from "@/components/ui/card";
import type { Answer } from "@/lib/api/shapes";
import { Cell } from "@/lib/pages/cells";
import { BlockCard } from "@/lib/pages/block-card";

type Collection = Answer<"getCollection">["collection"];

/** The address a visitor's site reads this collection from, by its key. */
export function Address({ record }: { record: Collection }) {
  return (
    <BlockCard>
      <CardContent>
        <Cell kind="code" value={`/collections/${record.key}`} />
      </CardContent>
    </BlockCard>
  );
}
