"use client";
import * as React from "react";

import { FormField } from "@/components/ui/form-field";
import { NativeSelect } from "@/components/ui/native-select";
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
import { updateStockReason } from "@/lib/api/generated/quarkino-operations";
import { ActionMenu } from "@/lib/pages/actions";
import { ReadFailure } from "@/lib/pages/blocks";
import { Cell, Chips } from "@/lib/pages/cells";
import { Note } from "@/lib/pages/PageDialogs";
import { NO_SUBJECT, usePage, useRecord } from "@/lib/pages/PageProvider";

import {
  everyKind,
  everyReason,
  kindName,
  reasonActions,
  reasonName,
  type Kind,
  type Reason,
} from "./stock";

/** Every reason, the ones that are off among them, so they can be switched on again. */
export function Reasons() {
  const { reading, runElsewhere, t } = usePage();
  const { words } = reading;
  const { record: kinds } = useRecord<readonly Kind[]>(everyKind);
  const [kind, setKind] = React.useState("");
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
  const shown = record.filter((reason) => !kind || reason.kind === kind);
  return (
    <div className="flex flex-col gap-4">
      {runElsewhere(updateStockReason) && <Note tone="info">{words("reasons-elsewhere")}</Note>}
      <FormField label={words("kind-column")} className="max-w-xs">
        <NativeSelect value={kind} onChange={(event) => setKind(event.target.value)}>
          <option value="">{words("any-kind")}</option>
          {[...new Set(record.map((reason) => reason.kind))].map((one) => (
            <option key={one} value={one}>
              {kindName(one, kinds)}
            </option>
          ))}
        </NativeSelect>
      </FormField>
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
            {shown.map((reason) => (
              <TableRow key={reason.id}>
                <TableHead scope="row">
                  <Cell kind="title" value={{ title: reasonName(reason), subtitle: reason.key }} />
                </TableHead>
                <TableCell>{kindName(reason.kind, kinds)}</TableCell>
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
                    subject={{
                      ...NO_SUBJECT,
                      // The dialog says the kind as this page does, and not by its key.
                      record: { ...reason, kindLabel: kindName(reason.kind, kinds) },
                      name: reasonName(reason),
                    }}
                  />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableScroll>
    </div>
  );
}
