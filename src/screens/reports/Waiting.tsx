"use client";
import * as React from "react";

import { Alert } from "@/components/ui/alert";
import { CodeBlock } from "@/components/ui/code-block";
import { StatusSteps } from "@/components/ui/status-steps";
import { getReportRun } from "@/lib/api/generated/quarkino-operations";
import { usePoll } from "@/lib/api/react/usePoll";
import type { Answer } from "@/lib/api/shapes";
import { ReadFailure } from "@/lib/pages/blocks";
import { resourceOf, usePage } from "@/lib/pages/PageProvider";
import { fillPath } from "@/lib/pages/schema";

import type { Handle, Result } from "./reports";

const STEPS = ["asked", "queued", "running", "ready"] as const;

/** A question the server answers in the background, watched until it has. */
export function Waiting({
  handle,
  onAskAgain,
  onRead,
  children,
}: {
  handle: Handle;
  /** Computes it anew. */
  onAskAgain: () => void;
  /** Reads the answer that is ready, the ordinary way. */
  onRead: () => void;
  children: (result: Result) => React.ReactNode;
}) {
  const { config, reading } = usePage();
  const { words } = reading;
  const id = handle.id ?? "";
  const { data, error, status } = usePoll<Answer<"getReportRun">>(
    resourceOf(config, getReportRun),
    fillPath(getReportRun.path, { id }),
    id,
    {
      settled: (run) => run.status === "ready" || run.status === "failed",
      enabled: id !== "",
    },
  );
  const run = data ?? handle;

  if (data?.status === "ready" && data.result) {
    return (
      <>
        <Alert
          variant="info"
          title={words("step-ready")}
          message={words("computing-left-out")}
          action={{ label: words("run"), onSelect: onRead }}
        />
        {children(data.result)}
      </>
    );
  }
  if (run.status === "failed") {
    return (
      <div className="flex flex-col gap-4">
        <Alert
          variant="danger"
          title={words("run-failed")}
          message={words("run-failed-body")}
          action={{ label: words("again"), onSelect: onAskAgain }}
        />
        {run.reason && (
          <CodeBlock
            code={run.reason}
            caption={words("run-error")}
            copy={{ label: words("copy"), copiedLabel: words("copied") }}
          />
        )}
      </div>
    );
  }
  if (error) return <ReadFailure error={error} onRetry={onRead} />;
  return (
    <div className="flex flex-col gap-4" aria-live="polite">
      <Alert variant="info" title={words("computing")} message={words("computing-body")} />
      <StatusSteps
        label={words("computing")}
        current={run.status === "running" ? "running" : "queued"}
        steps={STEPS.map((step) => ({ id: step, label: words(`step-${step}`) }))}
      />
      {status === "gave-up" && (
        <p className="text-theme-sm text-foreground-muted">{words("poll-gone")}</p>
      )}
    </div>
  );
}
