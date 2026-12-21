"use client";
import { useTranslations } from "next-intl";
import Link from "next/link";
import * as React from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ErrorState } from "@/components/ui/error-state";
import { FactList } from "@/components/ui/fact-list";
import { SkeletonText } from "@/components/ui/skeleton";
import { createIpBlock, liftIpBlock, listIpBlocks } from "@/lib/api/generated/quarkino-operations";
import { emptyListQuery } from "@/lib/api/list-query";
import type { CellValue, RowSource } from "@/lib/pages/binding";
import { PageColumns, ReadFailure } from "@/lib/pages/blocks";
import { Cell } from "@/lib/pages/cells";
import { usePage } from "@/lib/pages/PageProvider";
import { useRows } from "@/lib/pages/PageTable";
import type { ColumnKind } from "@/lib/pages/schema";

import { EVERY_ACTION, makerChip, stateChip, stateOf, targetOf, type Block } from "./security";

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

function BlockFacts({ block }: { block: Block }) {
  const { reading } = usePage();
  const tPages = useTranslations("pages");
  const { words } = reading;
  const facts: [id: string, kind: ColumnKind, value: CellValue][] = [
    ["address", "code", block.cidr || words("hashed")],
    ["state", "chip", stateChip(block, reading)],
    ["action", "text", block.action === EVERY_ACTION ? words("every-action") : block.action],
    ["reason", "text", block.reason],
    ["note", "text", block.note],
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
      </CardContent>
    </Card>
  );
}

export function BlockPage() {
  const { offered, reading, tools, viewHref } = usePage();
  const { words } = reading;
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
          <BlockFacts block={block} />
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
        </>
      }
      side={
        <>
          {active && (
            <Alert
              variant="warning"
              title={words("refuses-title")}
              message={words("refuses-body")}
            />
          )}
          <Alert variant="info" title={words("kept-title")} message={words("kept-body")} />
        </>
      }
    />
  );
}
