import { listImporters, downloadImportTemplate } from "@/lib/api/generated/quarkino-operations";
import type { Answer } from "@/lib/api/shapes";
import type { FormDialogBinding, ListBinding, PageBinding } from "@/lib/pages/binding";

import { ApplyDialog } from "./ApplyDialog";
import { ImportPage } from "./ImportPage";
import { importerWords, type Importer } from "./imports";
import { PickDialog } from "./PickDialog";
import { UploadPage } from "./UploadPage";

const list: ListBinding<Importer> = {
  kind: "list",
  operation: listImporters,
  // The server answers every importer the caller may write, at once.
  pick: (answer: Answer<"listImporters">) => answer.importers ?? [],
  rowId: (importer) => importer.key!,
  rowName: (importer, { words }) => importerWords.label(importer.key, importer.label, words),
  rowParams: (importer) => ({ key: importer.key! }),
  searchText: (importer, { words }) =>
    [importerWords.label(importer.key, importer.label, words), importer.label, importer.key].join(
      " ",
    ),
  counts: [{ words: "count-total" }],
  columns: {
    name: {
      value: (importer, { words }) => importerWords.label(importer.key, importer.label, words),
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
    pick: { kind: "custom", Component: PickDialog },
  },
};
