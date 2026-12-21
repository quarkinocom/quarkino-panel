"use client";
import { keepPreviousData } from "@tanstack/react-query";
import * as React from "react";

import { Alert } from "@/components/ui/alert";
import { Pagination } from "@/components/ui/pagination";
import { Sheet, SheetBody, SheetContent } from "@/components/ui/sheet";
import { SkeletonText } from "@/components/ui/skeleton";
import { drillThroughReport } from "@/lib/api/generated/quarkino-operations";
import { pageCount } from "@/lib/api/list-query";
import { useDetail } from "@/lib/api/react/hooks";
import type { Answer } from "@/lib/api/shapes";
import { ReadFailure } from "@/lib/pages/blocks";
import { resourceOf, usePage } from "@/lib/pages/PageProvider";
import { fillPath } from "@/lib/pages/schema";

import { populationOf, type Ask, type Opened, type Report } from "./reports";
import { ReportTable } from "./ReportTable";

const PAGE = 25;

/**
 * The records one figure was made of, as at the moment it was computed. Where the
 * server can no longer say which those were, it says so and no list is shown.
 */
export function Records({
  report,
  ask,
  at,
  opened,
  onClose,
  onComputeAgain,
}: {
  report: Report;
  ask: Ask;
  /** When the figure was computed. */
  at: string;
  opened: Opened;
  onClose: () => void;
  onComputeAgain: () => void;
}) {
  const { config, reading } = usePage();
  const { words } = reading;
  const [page, setPage] = React.useState(1);
  const path = fillPath(drillThroughReport.path, { key: report.key ?? "" });
  const query = {
    ...populationOf(ask),
    ...opened.cell,
    measure: opened.measure,
    at,
    page: String(page),
    pageSize: String(PAGE),
  };
  const { data, error, refetch, isPlaceholderData } = useDetail<Answer<"drillThroughReport">>(
    resourceOf(config, drillThroughReport),
    path,
    `${path}?${new URLSearchParams(query)}`,
    { placeholderData: keepPreviousData },
    query,
  );
  const title = words("records", { value: opened.shown });

  const body = () => {
    if (!data) {
      return error ? (
        <ReadFailure error={error} onRetry={() => void refetch()} />
      ) : (
        <SkeletonText lines={6} />
      );
    }
    if (data.reconstructed === false) {
      return (
        <Alert
          variant="warning"
          title={words("records-moved")}
          message={words("records-moved-body")}
          action={{ label: words("again"), onSelect: onComputeAgain }}
        />
      );
    }
    const pages = pageCount(data.total ?? 0, data.pageSize ?? PAGE);
    return (
      <>
        <p className="text-theme-sm text-foreground-muted">{words("records-exact")}</p>
        <ReportTable
          label={title}
          columns={data.columns ?? report.drillThrough?.columns ?? []}
          rows={data.records ?? []}
        />
        {pages > 1 && (
          <Pagination
            page={page}
            pageCount={pages}
            onPageChange={setPage}
            busy={isPlaceholderData}
          />
        )}
      </>
    );
  };

  return (
    <Sheet
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <SheetContent
        side="end"
        title={title}
        description={opened.column}
        closeLabel={words("close")}
      >
        <SheetBody scroll className="flex flex-col gap-4">
          {body()}
        </SheetBody>
      </SheetContent>
    </Sheet>
  );
}
