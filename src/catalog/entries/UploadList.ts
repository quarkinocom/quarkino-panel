import type { CatalogMeta } from "../types";

export const uploadListEntry: CatalogMeta = {
  name: "UploadList",
  importPath: "@/components/ui/upload-list",
  sourcePath: "src/components/ui/upload-list.tsx",
  kind: "primitive",
  summary:
    "The files a control holds — size, a bar while each travels, its own refusal, and remove or reorder with focus kept in the list.",
  whenNotToUse:
    "It uploads nothing and checks nothing: whoever sends the bytes hands over the rows, progress and the refusal already worded. In a form, MediaField is the whole field — policy, queue and picker — and draws through this. It is not a table of documents to browse; a list of records with columns is DataTable. Not named FileList, because that is the DOM's interface for what a picker hands over.",
  keywords: [
    "file list",
    "upload list",
    "attachments",
    "upload progress",
    "remove file",
    "reorder files",
    "rejected file",
    "files",
    "uploads",
  ],
  skills: ["schema-forms", "component-standards", "a11y-rtl", "loading-and-feedback"],
  related: ["MediaField", "DropZone", "Progress", "StatusChip"],
  variants: {},
  states: ["default", "loading", "error", "long", "read-only"],
  props: [
    {
      name: "items",
      type: "UploadListItem[]",
      required: true,
      description:
        "id, name, size in bytes, preview URL or a kind word. progress from 0 to 1 while it travels; error, already worded, when it did not go.",
    },
    {
      name: "onRemove · onMove",
      type: "(id) => void · (id, to) => void",
      description:
        "Each offers its controls only when passed — a control that exists only to mutate is absent, not disabled. A refused row's remove dismisses it; a travelling row has none.",
    },
    {
      name: "fallbackFocus",
      type: "RefObject<HTMLElement>",
      description:
        "Where focus goes when the last row that could take it is removed — the picker beside the list, usually.",
    },
  ],
  example: `<UploadList items={rows} onRemove={remove} fallbackFocus={pickerRef} />`,
};
