"use client";
import * as React from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ErrorState } from "@/components/ui/error-state";
import { FactList } from "@/components/ui/fact-list";
import { SkeletonText } from "@/components/ui/skeleton";
import { listImporters } from "@/lib/api/generated/quarkino-operations";
import { ReadFailure } from "@/lib/pages/blocks";
import { usePage, useRecord } from "@/lib/pages/PageProvider";
import type { Answer } from "@/lib/api/shapes";

import type { Importer } from "./imports";

/**
 * What a file for one import must hold. The file itself cannot be sent from
 * here (the panel's transport carries JSON only), so the page says so, and
 * offers the template to build the file from.
 */
export function UploadPage() {
  const { params, reading, tools } = usePage();
  const { words } = reading;
  const key = params.key ?? "";
  const all = useRecord<Importer[]>({
    operation: listImporters,
    pick: (answer: Answer<"listImporters">) => answer.importers ?? [],
  });
  if (all.error && !all.record) {
    return <ReadFailure error={all.error} onRetry={() => tools.refresh()} />;
  }
  if (!all.record) return <SkeletonText lines={6} />;
  const importer = all.record.find((one) => one.key === key);
  if (!importer) return <ErrorState kind="not-found" />;
  const columns = importer.columns ?? [];
  return (
    <div className="flex flex-col gap-5">
      <Alert variant="warning" title={words("up-cannot-title")} message={words("up-cannot-body")} />
      <Card>
        <CardHeader>
          <CardTitle>
            <span dir="auto">{importer.label}</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <FactList
            items={[
              { id: "f-key", label: words("f-key"), value: <code dir="ltr">{importer.key}</code> },
              ...(importer.description
                ? [{ id: "f-about", label: words("f-about"), value: importer.description }]
                : []),
              {
                id: "f-match",
                label: words("f-match"),
                value: importer.matchColumns?.join(", ") || words("none"),
              },
            ]}
          />
          <div>
            <Button type="button" onClick={() => tools.open("template", importer, importer.label)}>
              {words("template")}
            </Button>
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>{words("up-columns")}</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="flex flex-col gap-2">
            {columns.map((column) => (
              <li key={column.key}>
                <code dir="ltr" className="font-medium">
                  {column.key}
                </code>{" "}
                <span className="text-foreground-muted">
                  {column.label} · {column.readOnly ? words("read-only") : words("writable")}
                </span>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>{words("tips")}</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="flex flex-col gap-3">
            {(["1", "2", "3"] as const).map((n) => (
              <li key={n}>
                <span className="font-medium">{words(`tips-${n}`)}</span>
                <span className="text-foreground-muted block">{words(`tips-${n}b`)}</span>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
