import type { CatalogMeta } from "../types";

export const dropZoneEntry: CatalogMeta = {
  name: "DropZone",
  importPath: "@/components/ui/drop-zone",
  sourcePath: "src/components/ui/drop-zone.tsx",
  kind: "primitive",
  summary: "A surface that accepts dropped files, wrapped around the button that picks them.",
  whenNotToUse:
    "It is not an uploader and it is not a validator: it holds no policy, no upload service and no value, and it hands over whatever landed on it unchecked. For a field in a form, MediaField is the thing that uploads — it checks the server's UploadPolicy, reports each refusal with its own reason, and composes this. Never use it as the only route to a file: a keyboard cannot drag and a touch screen has no file drag at all, so the picker button in its children is the control and this is the enhancement around it.",
  keywords: [
    "drag and drop",
    "drop files here",
    "dropzone",
    "attach a file",
    "drop target",
    "upload area",
    "browse files",
    "upload",
    "drag",
    "drop",
  ],
  skills: ["component-standards", "a11y-rtl", "schema-forms", "security-review", "responsive"],
  related: ["MediaField", "EmptyState", "Button"],
  variants: {},
  // `active` is the drag hovering over it, which is the one state a still cell
  // cannot produce — the catalogue labels it "try it", and it is genuinely
  // tryable here: drag a file from the desktop onto the cell below.
  states: ["default", "active", "disabled", "long"],
  props: [
    {
      name: "onFiles",
      type: "(files: File[]) => void",
      required: true,
      description:
        "What was dropped. Nothing here has checked it — not the type, not the size, not how many — because only the caller knows what policy the server issued.",
    },
    {
      name: "children",
      type: "ReactNode",
      required: true,
      description:
        "The keyboard and coarse-pointer route to the same files, normally a Button that opens a picker. Required, and not for symmetry: the zone has no tab stop and no click handler of its own, so without this the files are reachable by mouse alone.",
    },
    {
      name: "label",
      type: "ReactNode",
      required: true,
      description: "What the zone says while nothing is over it.",
    },
    {
      name: "activeLabel",
      type: "ReactNode",
      description:
        "What it says while a drag is over it. Falls back to `label`. This is the matrix's `active` cell, and it is the one state on this page that hovering will not produce — the catalogue's hint for a live state says hover or focus, which is right for a button being pressed and wrong here. Drag a file onto the cell.",
    },
    {
      name: "description",
      type: "ReactNode",
      description: "What may be dropped, said before anything is rather than after it is refused.",
    },
    {
      name: "disabled",
      type: "boolean",
      default: "false",
      description:
        "The zone accepts nothing. A file drag is still cancelled while disabled — leaving it to the browser means the drop navigates away from the panel to display the file, taking the half-filled form with it.",
    },
    {
      name: "disabledLabel",
      type: "ReactNode",
      description:
        "Why it accepts nothing — a field at its limit reads differently from a form that is busy. Falls back to `label`.",
    },
    {
      name: "onDirectory",
      type: "(count: number) => void",
      description:
        "A folder was dropped and nothing inside it was read. Without a handler the folder is ignored, which is still better than passing on the single typeless entry the platform reports and letting a size check call it the wrong file type.",
    },
    {
      name: "icon",
      type: "ReactNode",
      description: "Replaces the default glyph. Decorative either way.",
    },
  ],
  example: `<DropZone\n  label={t("drop-here")}\n  activeLabel={t("drop-now")}\n  description={t("limit-size", { max: "2 MB" })}\n  onFiles={(files) => void upload(files)}\n>\n  <Button size="sm" variant="outline" onClick={() => input.current?.click()}>\n    {t("choose-file")}\n  </Button>\n</DropZone>`,
};
