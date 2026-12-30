import { listImporters } from "@/lib/api/generated/quarkino-operations";
import type { Answer } from "@/lib/api/shapes";
import type { FormDialogBinding, ListBinding, PageBinding } from "@/lib/pages/binding";

import { ApplyDialog } from "./ApplyDialog";
import { ImportPage } from "./ImportPage";
import { type Importer } from "./imports";
import { NotPreviewableDialog } from "./NotPreviewableDialog";
import { PickDialog } from "./PickDialog";
import { StopDialog } from "./StopDialog";
import { UploadPage } from "./UploadPage";

const list: ListBinding<Importer> = {
  kind: "list",
  operation: listImporters,
  // The server answers every importer the caller may write, at once.
  pick: (answer: Answer<"listImporters">) => answer.importers ?? [],
  rowId: (importer) => importer.key!,
  rowName: (importer) => importer.label ?? importer.key ?? "",
  rowParams: (importer) => ({ key: importer.key! }),
  searchText: (importer) =>
    [importer.label ?? importer.key ?? "", importer.label, importer.key].join(" "),
  counts: [{ words: "count-total" }],
  columns: {
    name: {
      value: (importer) => importer.label ?? importer.key ?? "",
    },
    key: { value: (importer) => importer.key },
    match: { value: (importer) => importer.matchColumns?.join(", ") },
    cols: { value: (importer) => importer.columns?.length ?? 0 },
  },
};

const template: FormDialogBinding<Importer> = {
  kind: "form",
  fields: { format: { name: "format", values: { csv: "csv", xlsx: "xlsx", jsonl: "jsonl" } } },
  initial: () => ({ format: "csv" }),
  request: (values, _page, importer) => ({
    params: { key: importer.key! },
    query: { format: typeof values.format === "string" ? values.format : "csv" },
  }),
};

export const binding: PageBinding = {
  views: {
    list,
    upload: { kind: "custom", Component: UploadPage },
    preview: { kind: "custom", Component: ImportPage },
  },
  dialogs: {
    template: template as FormDialogBinding<unknown>,
    apply: { kind: "custom", Component: ApplyDialog },
    applyPlaces: { kind: "custom", Component: ApplyDialog },
    stopPreview: { kind: "custom", Component: StopDialog },
    stopBest: { kind: "custom", Component: StopDialog },
    stopAll: { kind: "custom", Component: StopDialog },
    notPreviewable: { kind: "custom", Component: NotPreviewableDialog },
    pick: { kind: "custom", Component: PickDialog },
  },
};
