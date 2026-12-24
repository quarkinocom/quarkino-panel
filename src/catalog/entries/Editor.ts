import type { CatalogMeta } from "../types";

export const editorEntry: CatalogMeta = {
  name: "Editor",
  importPath: "@/components/ui/editor",
  sourcePath: "src/components/ui/editor.tsx",
  kind: "composed",
  summary:
    "Long-form text with structure: headings, lists, quotes, links, tables, pictures from a library, alignment and direction per paragraph.",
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
      name: "onSearchImages",
      type: "({ query, signal }) => Promise<EditorImage[]>",
      description:
        "Pictures already in a library. With it, the image control opens a chooser that browses and searches them, asks for the alternative text (prefilled from the library's own), and still takes a new file through `onUploadImage`.",
    },
    {
      name: "features",
      type: "readonly EditorFeature[]",
      default: "EDITOR_FEATURES",
      description:
        "What the toolbar offers **and what the document may hold**: a feature left out is not in the schema either, so a paste cannot bring it back. Narrow it to what the store keeps, or the operator's work is dropped on save.",
    },
    {
      name: "alignments",
      type: '("start" | "center" | "end" | "justify")[]',
      description: "Which alignments `align` offers. A store that keeps only some gets only those.",
    },
    {
      name: "clean",
      type: "(html: string) => string",
      description:
        "Applied to everything emitted, and to what an incoming value is compared with — the caller's sanitiser, so the boundary stays the caller's. The editor's own last value is never mistaken for a reset, so a cleaned value does not move the caret.",
    },
    {
      name: "maxLength",
      type: "number",
      description:
        "The limit, counted on the value as stored, shown under the text in `Textarea`'s words and said aloud as it nears.",
    },
    {
      name: "insertions",
      type: "EditorInsertion[]",
      description:
        "Fixed pieces of text put in at the caret from a menu — a template's placeholders, a signature. Each is `{ key, label, text, description? }`: the item is named by its label, and the description (what a value looks like, say) is a quieter line read after it. `insertLabel` names the menu.",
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
  clean={sanitizeHtml}
  features={["bold", "italic", "headings", "lists", "link", "image"]}
  onSearchImages={({ query, signal }) => searchLibrary(query, signal)}
  onUploadImage={async (file) => (await upload(file)).url}
/>`,
};
