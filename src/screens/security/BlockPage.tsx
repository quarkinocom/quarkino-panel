"use client";
import { useTranslations } from "next-intl";
import Link from "next/link";
import * as React from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ErrorState } from "@/components/ui/error-state";
import { FactList } from "@/components/ui/fact-list";
import { Heading } from "@/components/ui/heading-level";
import { SkeletonText } from "@/components/ui/skeleton";
import {
  createIpBlock,
  liftIpBlock,
  listIpBlocks,
  listSensitiveActions,
} from "@/lib/api/generated/quarkino-operations";
import { emptyListQuery } from "@/lib/api/list-query";
import type { CellValue, RowSource } from "@/lib/pages/binding";
import { PageColumns, ReadFailure } from "@/lib/pages/blocks";
import { Cell } from "@/lib/pages/cells";
import { usePage, useRecord } from "@/lib/pages/PageProvider";
import { useRows } from "@/lib/pages/PageTable";
import type { ColumnKind } from "@/lib/pages/schema";

import { RecordHistory } from "../audit/RecordHistory";
import {
  EVERY_ACTION,
  makerChip,
  sensitiveLabel,
  stateChip,
  stateOf,
  targetOf,
  type Block,
  type Policies,
} from "./security";

const ONE = emptyListQuery(1);

/** One block, asked for by id among the live ones or among those that are over. */
const oneOf = (active: "true" | "false"): RowSource<Block> => ({
  operation: listIpBlocks,
  query: ({ id = "" }) => ({ filters: { ids: id, active } }),
  rowId: ({ id }) => id,
  rowName: ({ id }) => id,
});
const LIVE = oneOf("true") as RowSource<unknown>;
const OVER = oneOf("false") as RowSource<unknown>;

/** What it closes: every action, or the one it names, in the words the panel has for it. */
const actionOf = (
  { action }: Block,
  actions: Policies["actions"] | undefined,
  words: (key: string) => string,
) =>
  action === EVERY_ACTION
    ? words("every-action")
    : sensitiveLabel(action, actions?.find(({ key }) => key === action)?.label ?? action, words);

function BlockFacts({
  block,
  actions,
}: {
  block: Block;
  actions: Policies["actions"] | undefined;
}) {
  const { reading } = usePage();
  const tPages = useTranslations("pages");
  const { words } = reading;
  const facts: [id: string, kind: ColumnKind, value: CellValue][] = [
    ["address", "code", block.cidr || words("hashed")],
    ["state", "chip", stateChip(block, reading)],
    ["action", "text", actionOf(block, actions, words)],
    ["reason", "text", block.reason],
    ["offence", "num", block.offenceCount],
    ["made-by", "chip", makerChip(block, reading)],
    ["created", "date", block.createdAt],
    ["ends", "date", block.expiresAt],
  ];
  if (block.liftedAt) {
    facts.push(
      ["lifted-at", "date", block.liftedAt],
      ["lifted-by", "text", block.liftedBy?.displayName],
    );
  }
  return (
    <Card>
      <CardContent>
        <FactList
          items={facts.map(([id, kind, value]) => ({
            id,
            label: words(id),
            value:
              value === null || value === undefined || value === "" ? undefined : (
                <Cell kind={kind} value={value} />
              ),
            missingReason: tPages("not-set"),
          }))}
        />
        {block.note && (
          <div className="mt-4 flex flex-col gap-1">
            <span className="text-theme-xs text-foreground-muted">{words("note")}</span>
            {/* A note written when lifting is a line of its own under the first. */}
            <p className="text-theme-sm text-foreground whitespace-pre-line">{block.note}</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function BlockPage() {
  const { offered, reading, tools, viewHref } = usePage();
  const { words } = reading;
  const { record: policies } = useRecord<Policies>({ operation: listSensitiveActions });
  const live = useRows(LIVE, ONE);
  const over = useRows(OVER, ONE);
  const block = (live.result?.items[0] ?? over.result?.items[0]) as Block | undefined;

  if (!block) {
    const failed = live.result ? over : live;
    if (failed.error) {
      return <ReadFailure error={failed.error} onRetry={() => void failed.refetch()} />;
    }
    if (!live.result || !over.result) return <SkeletonText lines={8} />;
    return (
      <div className="flex flex-col items-center gap-4">
        <ErrorState kind="not-found" message={words("block-gone")} />
        <Button asChild size="sm" variant="outline">
          <Link href={viewHref("blocks")}>{words("back-to-blocks")}</Link>
        </Button>
      </div>
    );
  }

  const active = stateOf(block) === "active";
  return (
    <PageColumns
      main={
        <>
          <BlockFacts block={block} actions={policies?.actions} />
          <div className="flex flex-wrap gap-2">
            {active && offered(liftIpBlock) && (
              <Button
                type="button"
                onClick={() => tools.open("lift", block, targetOf(block, reading))}
              >
                {words("lift")}
              </Button>
            )}
            {/* A hashed address cannot be read back, so there is nothing to repeat. */}
            {!active && block.cidr && offered(createIpBlock) && (
              <Button
                type="button"
                variant="outline"
                onClick={() => tools.open("block", block, block.cidr!)}
              >
                {words("again")}
              </Button>
            )}
          </div>
          <Heading className="text-foreground text-base font-semibold">{words("history")}</Heading>
          <RecordHistory targetType="ip_block" targetId={block.id} />
        </>
      }
      side={
        <>
          {active && (
            <Alert
              variant="warning"
              title={words("refuses-title")}
              message={
                block.action === EVERY_ACTION
                  ? words("refuses-body")
                  : words("refuses-one", { action: actionOf(block, policies?.actions, words) })
              }
            />
          )}
          <Alert variant="info" title={words("kept-title")} message={words("kept-body")} />
        </>
      }
    />
  );
}
