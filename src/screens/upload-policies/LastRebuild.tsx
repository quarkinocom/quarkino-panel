"use client";
import { useQueryClient } from "@tanstack/react-query";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { FactList, type Fact } from "@/components/ui/fact-list";
import { StatusChip } from "@/components/ui/status-chip";
import {
  getMedia,
  getUploadPolicy,
  listMedia,
  regenerateUploadPolicyRenditions,
} from "@/lib/api/generated/quarkino-operations";
import { usePoll } from "@/lib/api/react/usePoll";
import type { Answer } from "@/lib/api/shapes";
import { CARD_LINK, SectionCard } from "@/lib/pages/block-card";
import { Cell } from "@/lib/pages/cells";
import { usePage } from "@/lib/pages/PageProvider";
import { fillPath } from "@/lib/pages/schema";

import { rebuilding, type PolicyDetail, type Regeneration } from "./policies";

const TONES = { queued: "neutral", running: "info", done: "success", failed: "danger" } as const;

/** The reads of the library, whichever screen asked: a query is named `<screen>/<operation>`. */
const PICTURES = new RegExp(`/(${listMedia.id}|${getMedia.id})\\b`);

/** How the last rebuild stands, asked about again until it ends. */
function Standing({ record, own }: { record: PolicyDetail; own: Regeneration }) {
  const { offered, reading, tools } = usePage();
  const { words } = reading;
  const id = record.id!;
  const { data } = usePoll<Answer<"getUploadPolicy">>(
    "upload-policies/rebuild",
    fillPath(getUploadPolicy.path, { id }),
    id,
    {
      enabled: rebuilding(own),
      settled: ({ policy }) => !policy?.regeneration || !rebuilding(policy.regeneration),
    },
  );
  const asked = data?.policy?.regeneration;
  // The answer to an older request says nothing of the one the page has read since.
  const last = asked && rebuilding(own) && asked.requestedAt >= own.requestedAt ? asked : own;
  const waiting = rebuilding(last);
  // Every size it cut again has a new address, and the pictures read before it have the old.
  const finished = rebuilding(own) && last.status === "done";
  const client = useQueryClient();
  React.useEffect(() => {
    if (!finished) return;
    void client.invalidateQueries({
      predicate: ({ queryKey }) => PICTURES.test(String(queryKey[2])),
    });
  }, [client, finished]);
  const { counts } = last;

  const at = (id: string, when: string | null, missing: string): Fact => ({
    id,
    label: words(`rebuild-${id}`),
    value: when ? <Cell kind="date" value={when} /> : undefined,
    missingReason: words(missing),
    missingShown: words(missing),
  });
  const files = (id: string, count: number | undefined): Fact => ({
    id,
    label: words(`rebuild-${id}`),
    value: count === undefined ? undefined : words("files", { count }),
    missingReason: words("no-counts"),
  });

  return (
    <SectionCard
      title={words("rebuild")}
      actions={
        waiting ? (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className={CARD_LINK}
            onClick={() => tools.refresh()}
          >
            {words("rebuild-refresh")}
          </Button>
        ) : (
          offered(regenerateUploadPolicyRenditions) && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className={CARD_LINK}
              onClick={() => tools.open("regenerate", record, record.displayTitle || record.name)}
            >
              {words("rebuild-again")}
            </Button>
          )
        )
      }
    >
      <FactList
        items={[
          {
            id: "status",
            label: words("rebuild-status"),
            value: (
              <span role="status">
                <StatusChip tone={TONES[last.status]}>{words(`state-${last.status}`)}</StatusChip>
              </span>
            ),
            missingReason: "",
          },
          at("requested", last.requestedAt, "not-started"),
          at("started", last.startedAt, "not-started"),
          at("finished", last.finishedAt, "not-finished"),
          ...(last.status === "done"
            ? [
                files("built", counts?.processed),
                files("skipped", counts?.skipped),
                files("failed", counts?.failed),
              ]
            : []),
        ]}
      />
    </SectionCard>
  );
}

/** Nothing where none is remembered, or where the server does not say. */
export function LastRebuild({ record }: { record: PolicyDetail }) {
  return record.regeneration ? <Standing record={record} own={record.regeneration} /> : null;
}
