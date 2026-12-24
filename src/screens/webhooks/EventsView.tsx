"use client";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { SkeletonText } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableScroll,
} from "@/components/ui/table";
import { listWebhookEvents } from "@/lib/api/generated/quarkino-operations";
import { ReadFailure } from "@/lib/pages/blocks";
import { Cell, Chips } from "@/lib/pages/cells";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import { stabilityChip, type EventKind } from "./webhooks";

/** Every event this instance composes, with the version that promises its payload. */
export function EventsView() {
  const { reading, tools } = usePage();
  const { words } = reading;
  const { record, error, refetch } = useRecord<readonly EventKind[]>({
    operation: listWebhookEvents,
    pick: (answer: { events: readonly EventKind[] }) => answer.events,
  });
  if (!record) {
    return error ? (
      <ReadFailure error={error} onRetry={() => void refetch()} />
    ) : (
      <SkeletonText lines={8} />
    );
  }
  if (record.length === 0) {
    return <p className="text-theme-sm text-foreground-muted">{words("no-events")}</p>;
  }
  return (
    <TableScroll label={words("events")} pinFirstColumn>
      <Table>
        <TableCaption visuallyHidden>{words("events")}</TableCaption>
        <TableHeader>
          <TableRow>
            {["event", "states", "since", "stability"].map((column) => (
              <TableHead key={column}>{words(column)}</TableHead>
            ))}
            <TableHead>
              <span className="sr-only">{words("schema")}</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {record.map((event) => (
            <TableRow key={event.key}>
              <TableHead scope="row">
                <Cell kind="code" value={event.key} />
              </TableHead>
              <TableCell>
                {/* The server's sentence, in its own direction: an English one in a
                    Persian page keeps its full stop at its own end. */}
                <bdi>{event.description}</bdi>
              </TableCell>
              <TableCell>
                <Cell kind="code" value={event.since} />
              </TableCell>
              <TableCell>
                <Chips chips={[stabilityChip(event, reading)]} />
              </TableCell>
              <TableCell>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => tools.open("schema", event, event.key)}
                >
                  {words("schema")}
                </Button>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableScroll>
  );
}
