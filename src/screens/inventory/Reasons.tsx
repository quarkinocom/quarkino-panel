"use client";
import * as React from "react";

import { NumberValue } from "@/components/ui/number-value";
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
import { ActionMenu } from "@/lib/pages/actions";
import { ReadFailure } from "@/lib/pages/blocks";
import { Cell, Chips } from "@/lib/pages/cells";
import { NO_SUBJECT, usePage, useRecord } from "@/lib/pages/PageProvider";

import { everyReason, kindName, reasonActions, reasonName, type Reason } from "./stock";

/** Every reason, the ones that are off among them, so they can be switched on again. */
export function Reasons() {
  const { reading, t } = usePage();
  const { words } = reading;
  const { record, error, refetch } = useRecord<readonly Reason[]>(everyReason);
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
  const label = t("views.reasons.title");
  return (
    <TableScroll label={label} pinFirstColumn framed>
      <Table>
        <TableCaption visuallyHidden>{label}</TableCaption>
        <TableHeader>
          <TableRow>
            {["reason", "kind-column", "system", "order", "state"].map((column) => (
              <TableHead key={column}>{words(column)}</TableHead>
            ))}
            <TableHead>
              <span className="sr-only">{words("edit-reason")}</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {record.map((reason) => (
            <TableRow key={reason.id}>
              <TableHead scope="row">
                <Cell
                  kind="title"
                  value={{ title: reasonName(reason, reading), subtitle: reason.key }}
                />
              </TableHead>
              <TableCell>{kindName(reason.kind, reading)}</TableCell>
              <TableCell>
                <Cell kind="bool" value={reason.isSystem} />
              </TableCell>
              <TableCell>
                <NumberValue value={reason.sortOrder} />
              </TableCell>
              <TableCell>
                <Chips
                  chips={[
                    reason.isActive
                      ? { label: words("active"), tone: "success" }
                      : { label: words("off"), tone: "neutral" },
                  ]}
                />
              </TableCell>
              <TableCell>
                <ActionMenu
                  actions={reasonActions(reason)}
                  subject={{ ...NO_SUBJECT, record: reason, name: reason.name }}
                />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableScroll>
  );
}
