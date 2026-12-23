"use client";
import * as React from "react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Chips } from "@/lib/pages/cells";
import { usePage } from "@/lib/pages/PageProvider";

import type { Tested } from "./storage";

export type Testing =
  | { name: string; state: "running" }
  | { name: string; state: "answered"; result: Tested }
  /** The test itself never got an answer: not the same as a store that refused. */
  | { name: string; state: "unreached"; message: string };

const STEPS = ["put", "head", "delete"] as const;

/**
 * What a connection test answered: the three steps in the order they ran, which
 * of them failed, and what the store said when it refused, in its own words.
 * A step after a failed write did not run, and says so.
 *
 * The region is always there, so the answer is heard wherever focus went.
 */
export function TestResult({ testing }: { testing: Testing | null }) {
  const { words } = usePage().reading;
  return (
    <div role="status" aria-live="polite">
      {testing && testing.state !== "running" && (
        <Card tone={testing.state === "answered" && testing.result.ok ? "success" : "danger"}>
          <CardHeader>
            <CardTitle>
              {testing.state === "answered" && testing.result.ok
                ? words("test-passed", { name: testing.name })
                : words("test-failed", { name: testing.name })}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {testing.state === "unreached" ? (
              <p className="text-theme-sm text-foreground leading-prose">{testing.message}</p>
            ) : (
              <ol className="flex list-none flex-col gap-3">
                {STEPS.map((step) => {
                  const { ok, error } = testing.result[step];
                  const chip = ok
                    ? { label: words("step-ok"), tone: "success" as const }
                    : error === null
                      ? { label: words("step-skipped"), tone: "neutral" as const }
                      : { label: words("step-failed"), tone: "danger" as const };
                  return (
                    <li key={step} className="flex flex-col gap-1">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="text-theme-sm text-foreground font-medium">
                          {words(`step.${step}`)}
                        </span>
                        <Chips chips={[chip]} />
                      </span>
                      {error !== null && (
                        <code
                          dir="ltr"
                          className="text-theme-xs text-foreground bg-surface-sunken rounded-item px-2 py-1 break-words"
                        >
                          {error}
                        </code>
                      )}
                    </li>
                  );
                })}
              </ol>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
