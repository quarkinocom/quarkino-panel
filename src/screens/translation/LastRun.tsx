"use client";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { getBulkTranslation } from "@/lib/api/generated/quarkino-operations";
import { useKeyRoot } from "@/lib/api/react/useKeyRoot";
import { useKept } from "@/lib/pages/kept";
import { usePage } from "@/lib/pages/PageProvider";

import { ReadFigure } from "./figures";
import { LAST_RUN, over, type Run } from "./translation";

/** The id of the last run started from this browser, in the workspace the page is in. */
export function useLastRun() {
  const { workspace } = useKeyRoot();
  return useKept(`${LAST_RUN}:${workspace ?? ""}`);
}

/** How far the last run is. No request lists them, so another browser's is not known here. */
export function LastRun() {
  const { offered, reading, viewHref } = usePage();
  const { words } = reading;
  const [id] = useLastRun();
  if (!id || !offered(getBulkTranslation)) return null;
  return (
    <ReadFigure<Run>
      label={words("last-run")}
      source={{ operation: getBulkTranslation, params: () => ({ id }) }}
    >
      {(run) => (
        <span className="flex flex-wrap items-center justify-between gap-2">
          {words("last-run-of", { done: over(run), total: run.counts.total })}
          <Button asChild size="sm" variant="outline">
            <Link href={viewHref("run", { id })}>{words("last-run-open")}</Link>
          </Button>
        </span>
      )}
    </ReadFigure>
  );
}
