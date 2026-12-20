import type { CatalogMeta } from "../types";

export const editorEntry: CatalogMeta = {
  name: "Editor",
  importPath: "@/components/ui/editor",
  sourcePath: "src/components/ui/editor.tsx",
  kind: "composed",
  summary: "Long-form text with structure: headings, lists, tables, images and video.",
  whenNotToUse:
    "For a value that is one line, or one that a machine reads back. A title is an Input and a config blob is a JSON field — an editor invites structure into a field that has nowhere to put it.",
  keywords: [
    "rich text",
    "wysiwyg",
    "markdown",
    "editor",
    "prose",
    "article",
    "body",
    "table",
    "write",
    "tiptap",
  ],
  skills: ["security-review", "a11y-rtl", "i18n", "performance-budget", "component-standards"],
  related: ["RichTextField", "Textarea", "MediaField"],
  variants: {},
  states: ["default", "filled", "invalid", "required", "disabled", "read-only", "overflow"],
  formControl: {},
  props: [
    {
      name: "value",
      type: "string",
      required: true,
      description:
        "HTML or markdown, whichever `format` says. Read in on mount and on a real reset, never fed back on every keystroke.",
    },
    {
      name: "onChange",
      type: "(value: string) => void",
      required: true,
      description: "Fires on every document change, already serialised to `format`.",
    },
    {
      name: "format",
      type: '"html" | "markdown"',
      default: '"html"',
      description:
        "Neither is the editor's own — it holds a ProseMirror document and both are serialisations of it, so a fork stores whichever its backend wants rather than converting through a shape the panel preferred.",
    },
    {
      name: "onUploadImage",
      type: "(file: File) => Promise<string>",
      description:
        "Resolves to a URL. Without it the image control is **absent rather than broken**: the base names no upload endpoint, the same reason the notification bell disappears where a backend has no inbox.",
    },
    {
      name: "onUploadVideo",
      type: "(file: File) => Promise<string>",
      description: "The same contract, for the video node Tiptap does not ship.",
    },
    {
      name: "readOnly",
      type: "boolean",
      description:
        "Hides the toolbar as well as locking the text: a control that cannot act should not be drawn.",
    },
    {
      name: "minHeight",
      type: "number",
      default: "240",
      description: "It grows past this; it never starts smaller.",
    },
  ],
  example: `<Editor
  value={body}
  onChange={setBody}
  format="html"
  onUploadImage={async (file) => (await upload(file)).url}
/>`,
};
