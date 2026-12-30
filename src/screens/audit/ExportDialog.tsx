"use client";
import { useListQueryUrl } from "@/hooks/useListQueryUrl";
import { instantsOf } from "@/lib/instant";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { Note } from "@/lib/pages/PageDialogs";
import { usePage } from "@/lib/pages/PageProvider";

import { ListExportDialog } from "../exports/ListExportDialog";

/** The list's filters that the file takes too. */
const FILTERS = ["action", "targetType", "actorId"] as const;
const PAGE = { pageSize: 20 };

/** The audit log's file version: an export of its own list. */
export function ExportDialog({ onClose }: CustomDialogProps) {
  const { words } = usePage().reading;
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
    >
      {filters?.targetId ? <Note tone="warning">{words("export-every-record")}</Note> : null}
    </ListExportDialog>
  );
}
