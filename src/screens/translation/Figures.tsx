"use client";
import * as React from "react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import type { RecordSource } from "@/lib/pages/binding";
import { useRecord } from "@/lib/pages/PageProvider";

/** One figure, in the shape the page's other figures have. */
export function Figure({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-foreground-muted font-medium">{label}</CardTitle>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

/** A figure of its own request. One that fails says nothing: the page has others. */
export function ReadFigure<T>({
  label,
  source,
  children,
}: {
  label: string;
  source: RecordSource<T>;
  children: (record: T) => React.ReactNode;
}) {
  const { record, error } = useRecord(source);
  if (error && !record) return null;
  return (
    <Figure label={label}>
      {record ? (
        <span className="text-title-sm text-foreground font-semibold">{children(record)}</span>
      ) : (
        <Skeleton className="h-8 w-28" />
      )}
    </Figure>
  );
}
