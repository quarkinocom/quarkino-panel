"use client";
import Link from "next/link";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/error-state";
import { Heading } from "@/components/ui/heading-level";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
} from "@/components/ui/item";
import { RelativeTime } from "@/components/ui/relative-time";
import { StatusChip } from "@/components/ui/status-chip";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableScroll,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  confirmTimelineNode,
  createRemark,
  getRecordHistory,
  getTimeline,
  listRemarks,
  recordTimelineNode,
  restoreHistoryValue,
  searchChangeHistory,
} from "@/lib/api/generated/quarkino-operations";
import type { RowSource } from "@/lib/pages/binding";
import { usePage } from "@/lib/pages/PageProvider";

import { Paged } from "./Paged";
import { RecordLabels } from "./RecordLabels";
import {
  ownerOf,
  restorable,
  toolsOf,
  typeName,
  type Change,
  type Node,
  type Remark,
  type Tool,
} from "./records";
import { RemarkItem } from "./RemarkItem";
import { Value } from "./Value";

const TIMELINE: RowSource<Node> = {
  operation: getTimeline,
  rowId: ({ id }) => id,
  rowName: ({ label }) => label,
};
const REMARKS: RowSource<Remark> = {
  operation: listRemarks,
  rowId: ({ id }) => id,
  rowName: ({ body }) => body,
};
const HISTORY: RowSource<Change> = {
  operation: getRecordHistory,
  rowId: ({ id }) => id,
  rowName: ({ id }) => id,
};

function Timeline() {
  const { offered, params, reading, tools } = usePage();
  const { words } = reading;
  return (
    <div className="flex flex-col gap-4">
      {offered(recordTimelineNode) && (
        <div>
          <Button
            type="button"
            size="sm"
            onClick={() => tools.open("recordNode", params.targetType)}
          >
            {words("record-step")}
          </Button>
        </div>
      )}
      <Paged source={TIMELINE} empty="no-timeline">
        {(nodes) => (
          <ItemGroup separated>
            {nodes.map((node) => (
              <Item key={node.id} className="flex-wrap">
                <ItemContent>
                  <ItemTitle>
                    <bdi>{node.label}</bdi>
                  </ItemTitle>
                  <ItemDescription>
                    <bdi>{node.actor?.displayName ?? words("system")}</bdi>{" "}
                    <RelativeTime value={node.occurredAt} />
                  </ItemDescription>
                </ItemContent>
                {node.confirmable && (
                  <ItemActions>
                    {node.confirmedAt ? (
                      <StatusChip tone="success">
                        {words("confirmed-by", {
                          name: node.confirmedBy?.displayName ?? words("someone"),
                        })}
                      </StatusChip>
                    ) : (
                      <>
                        <StatusChip tone="warning">{words("waits")}</StatusChip>
                        {offered(confirmTimelineNode) && (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => tools.open("confirmNode", node, node.label)}
                          >
                            {words("confirm-step")}
                          </Button>
                        )}
                      </>
                    )}
                  </ItemActions>
                )}
              </Item>
            ))}
          </ItemGroup>
        )}
      </Paged>
    </div>
  );
}

function Remarks() {
  const { offered, reading, tools } = usePage();
  return (
    <div className="flex flex-col gap-4">
      {offered(createRemark) && (
        <div>
          <Button type="button" size="sm" onClick={() => tools.open("remark")}>
            {reading.words("add-remark")}
          </Button>
        </div>
      )}
      <Paged source={REMARKS} empty="no-remarks">
        {(remarks) => (
          <ItemGroup separated>
            {remarks.map((remark) => (
              <RemarkItem key={remark.id} remark={remark} withThread />
            ))}
          </ItemGroup>
        )}
      </Paged>
    </div>
  );
}

function FieldHistory() {
  const { offered, params, reading, tools } = usePage();
  const { words } = reading;
  const { targetType = "", targetId = "" } = params;
  return (
    <Paged source={HISTORY} empty="no-history">
      {(batches) => (
        <TableScroll label={words("history")}>
          <Table aria-label={words("history")}>
            <TableHeader>
              <TableRow>
                {["field", "from", "to", "by", "when"].map((name) => (
                  <TableHead key={name}>{words(name)}</TableHead>
                ))}
                <TableHead>
                  <span className="sr-only">{words("restore")}</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {batches.flatMap((batch) =>
                batch.changes.map((change) => {
                  const back = restorable(
                    { targetType, targetId, changeRecordId: batch.id },
                    change,
                    batch.operation,
                    reading,
                  );
                  const state = {
                    recorded: change.valuesRecorded,
                    truncated: change.truncated,
                  };
                  return (
                    <TableRow key={`${batch.id}-${change.field}`}>
                      <TableCell>
                        <bdi>{change.label}</bdi>
                      </TableCell>
                      <TableCell>
                        <Value value={change.oldValue} {...state} />
                      </TableCell>
                      <TableCell>
                        <Value value={change.newValue} {...state} />
                      </TableCell>
                      <TableCell>
                        <bdi>{batch.actor?.displayName ?? words("system")}</bdi>
                      </TableCell>
                      <TableCell>
                        <RelativeTime value={batch.occurredAt} />
                      </TableCell>
                      <TableCell>
                        {back && offered(restoreHistoryValue) && (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => tools.open("restore", back, change.label)}
                          >
                            {words("restore")}
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                }),
              )}
            </TableBody>
          </Table>
        </TableScroll>
      )}
    </Paged>
  );
}

const PARTS: Readonly<Record<Tool, React.ComponentType>> = {
  timeline: Timeline,
  remarks: Remarks,
  history: FieldHistory,
};

/** What the panel keeps beside any record: its timeline, what staff wrote on it, its changes. */
export function RecordTools() {
  const { offered, params, reading, viewHref } = usePage();
  const { words } = reading;
  const { targetType = "", targetId = "" } = params;
  const tools = toolsOf(targetType);
  const owner = ownerOf(targetType);
  if (tools.length === 0) return <ErrorState kind="not-found" message={words("unknown-type")} />;
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Heading className="text-foreground text-lg font-semibold">
          {typeName(targetType, reading)} <bdi>{targetId}</bdi>
        </Heading>
        {offered(searchChangeHistory) && (
          <Button asChild size="sm" variant="outline">
            <Link href={viewHref("history")}>{words("search-history")}</Link>
          </Button>
        )}
      </div>
      {owner && <RecordLabels ownerType={owner} />}
      <Tabs defaultValue={tools[0]}>
        <TabsList>
          {tools.map((tool) => (
            <TabsTrigger key={tool} value={tool}>
              {words(tool)}
            </TabsTrigger>
          ))}
        </TabsList>
        {tools.map((tool) => {
          const Part = PARTS[tool];
          return (
            <TabsContent key={tool} value={tool} className="pt-5">
              <Part />
            </TabsContent>
          );
        })}
      </Tabs>
    </div>
  );
}
