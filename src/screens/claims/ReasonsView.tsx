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
import {
  deleteClaimReason,
  listClaimReasonsForAdmin,
  updateClaimReason,
} from "@/lib/api/generated/quarkino-operations";
import { ReadFailure } from "@/lib/pages/blocks";
import { Cell, Chips } from "@/lib/pages/cells";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import { listedReasonName, type Reason } from "./claims";

/** The rules of every return, one reason at a time. They are the instance's, not an organisation's. */
export function ReasonsView() {
  const { offered, reading, tools } = usePage();
  const { words } = reading;
  const { record, error, refetch } = useRecord<readonly Reason[]>({
    operation: listClaimReasonsForAdmin,
    pick: (answer: { reasons: readonly Reason[] }) => answer.reasons,
  });
  if (!record) {
    return error ? (
      <ReadFailure error={error} onRetry={() => void refetch()} />
    ) : (
      <SkeletonText lines={8} />
    );
  }
  if (record.length === 0) {
    return <p className="text-theme-sm text-foreground-muted">{words("no-reasons")}</p>;
  }
  const mayEdit = offered(updateClaimReason);
  const mayDelete = offered(deleteClaimReason);
  const yes = (value: boolean) => words(value ? "yes" : "no");
  return (
    <TableScroll label={words("reasons")} pinFirstColumn framed>
      <Table>
        <TableCaption visuallyHidden>{words("reasons")}</TableCaption>
        <TableHeader>
          <TableRow>
            {["reason", "window", "evidence", "restocks", "active", "kind"].map((column) => (
              <TableHead key={column}>{words(column)}</TableHead>
            ))}
            {(mayEdit || mayDelete) && (
              <TableHead>
                <span className="sr-only">{words("edit")}</span>
              </TableHead>
            )}
          </TableRow>
        </TableHeader>
        <TableBody>
          {record.map((reason) => (
            <TableRow key={reason.id}>
              <TableHead scope="row">
                <Cell
                  kind="title"
                  value={{ title: listedReasonName(reason, reading), subtitle: reason.key }}
                />
              </TableHead>
              <TableCell>
                {reason.deadlineDays === null ? (
                  words("no-deadline")
                ) : (
                  <span className="tabular-nums">
                    {words("window-days", { count: reason.deadlineDays })}
                  </span>
                )}
              </TableCell>
              <TableCell>{yes(reason.requiresEvidence)}</TableCell>
              <TableCell>{yes(reason.restocks)}</TableCell>
              <TableCell>{yes(reason.isActive)}</TableCell>
              <TableCell>
                <Chips
                  chips={[
                    reason.isSystem
                      ? { label: words("system"), tone: "neutral" }
                      : { label: words("own"), tone: "info" },
                  ]}
                />
              </TableCell>
              {(mayEdit || mayDelete) && (
                <TableCell>
                  <span className="inline-flex flex-wrap gap-2">
                    {mayEdit && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => tools.open("reasonEdit", reason, reason.name)}
                      >
                        {words("edit")}
                      </Button>
                    )}
                    {/* The ones the core ships cannot be deleted: switch them off. */}
                    {mayDelete && !reason.isSystem && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => tools.open("reasonDelete", reason, reason.name)}
                      >
                        {words("delete")}
                      </Button>
                    )}
                  </span>
                </TableCell>
              )}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableScroll>
  );
}
