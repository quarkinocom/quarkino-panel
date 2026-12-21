"use client";
import { Card, CardContent } from "@/components/ui/card";
import type { Answer } from "@/lib/api/shapes";
import { Cell } from "@/lib/pages/cells";

type Collection = Answer<"getCollection">["collection"];

/** The address a visitor's site reads this collection from, by its key. */
export function Address({ record }: { record: Collection }) {
  return (
    <Card>
      <CardContent>
        <Cell kind="code" value={`/collections/${record.key}`} />
      </CardContent>
    </Card>
  );
}
