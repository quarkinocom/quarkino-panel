"use client";
import { useListQueryUrl } from "@/hooks/useListQueryUrl";
import type { CustomDialogProps } from "@/lib/pages/binding";

import { ListExportDialog } from "../exports/ListExportDialog";

const PAGE = { pageSize: 20 };

/** Everyone the search shows, as a file. The search is the only filter there is. */
export function ExportPeopleDialog({ onClose }: CustomDialogProps) {
  const [{ search }] = useListQueryUrl(PAGE);
  return (
    <ListExportDialog
      exporter="people.of_organization"
      dialog={() => "export"}
      filters={search ? { q: search } : {}}
      onClose={onClose}
    />
  );
}
