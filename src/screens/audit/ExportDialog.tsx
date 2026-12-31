"use client";
import { useListQueryUrl } from "@/hooks/useListQueryUrl";
import { instantsOf } from "@/lib/instant";
import type { CustomDialogProps } from "@/lib/pages/binding";

import { ListExportDialog } from "../exports/ListExportDialog";

/** The list's filters that the file takes too. */
const FILTERS = ["action", "targetType", "targetId", "actorId"] as const;
const PAGE = { pageSize: 20 };

/** The audit log's file version: an export of its own list. */
export function ExportDialog({ onClose }: CustomDialogProps) {
  const [{ filters, range }] = useListQueryUrl(PAGE);
  return (
    <ListExportDialog
      exporter="system.audit_logs"
      dialog={(mayIncludePersonal) => (mayIncludePersonal ? "export" : "exportPlain")}
      filters={{
        ...Object.fromEntries(
          FILTERS.flatMap((key) => {
            const value = filters?.[key];
            return typeof value === "string" && value ? [[key, value]] : [];
          }),
        ),
        ...instantsOf(range ?? {}),
      }}
      onClose={onClose}
    />
  );
}
