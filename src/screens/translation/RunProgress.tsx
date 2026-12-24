"use client";
import { CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { usePage } from "@/lib/pages/PageProvider";
import { BlockCard } from "@/lib/pages/block-card";

import { over, type Run } from "./translation";

export function RunProgress({ record }: { record: Run }) {
  const { words } = usePage().reading;
  return (
    <BlockCard>
      <CardContent>
        <Progress
          label={words("progress")}
          value={over(record)}
          max={record.counts.total}
          readout="ratio"
        />
      </CardContent>
    </BlockCard>
  );
}
