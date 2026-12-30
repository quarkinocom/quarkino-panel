"use client";
import type { CustomDialogProps } from "@/lib/pages/binding";

import { ListExportDialog } from "../exports/ListExportDialog";

/** The places an import wrote, as a file. The server takes no filter for it. */
export const ExportPlacesDialog = ({ onClose }: CustomDialogProps) => (
  <ListExportDialog
    exporter="geo.divisions"
    dialog={() => "export"}
    filters={{}}
    onClose={onClose}
  />
);
