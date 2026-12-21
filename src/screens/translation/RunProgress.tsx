"use client";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { usePage } from "@/lib/pages/PageProvider";

import { over, type Run } from "./translation";

export function RunProgress({ record }: { record: Run }) {
  const { words } = usePage().reading;
  return (
    <Card>
      <CardContent>
        <Progress
          label={words("progress")}
          value={over(record)}
          max={record.counts.total}
          readout="ratio"
        />
      </CardContent>
    </Card>
  );
}
