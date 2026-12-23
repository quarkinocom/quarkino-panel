import type { CatalogMeta } from "../types";

export const richTextFieldEntry: CatalogMeta = {
  name: "RichTextField",
  importPath: "@/components/fields",
  sourcePath: "src/components/fields/RichTextField.tsx",
  kind: "composed",
  summary:
    "RICHTEXT in a schema form: the full Editor, loaded when the field mounts, with the sanitiser on what goes in and what comes out.",
  whenNotToUse:
    "For plain prose. A textarea stores exactly what was typed and needs no sanitiser; this brings an editor and an allowlist that a summary field has no use for. For text that is sent as plain text — a text message, a push — use TextareaField with `measure`.",
  keywords: ["richtext", "html", "wysiwyg", "editor", "formatted", "content", "body"],
  skills: [
    "schema-forms",
    "security-review",
    "component-standards",
    "a11y-rtl",
    "performance-budget",
  ],
  related: ["Editor", "TextareaField", "SchemaForm", "MediaField"],
  variants: {},
  states: ["default", "filled", "invalid", "required", "disabled", "read-only", "overflow"],
  formControl: {},
  props: [
    {
      name: "field",
      type: "FieldMetadata",
      required: true,
      description:
        "The server's description. `config.features` narrows what the editor offers (and what the document may hold), `config.alignments` the alignments, `config.insert` and `config.insertLabel` add a menu of fixed text, `config.maxLength` is counted on the stored markup and shown, and `config.minHeight` sets where it starts. Pictures come from the `library` field service, and new ones go up through `embed` (the address the server gives a document, which is what it finds the file in use by) or, without it, `upload`; with none, the picture control is absent.",
    },
  ],
  example: `<FieldServicesProvider services={{ embed, upload, library }}>\n  <SchemaForm\n    fields={[{ key: "body", type: "RICHTEXT", label, required: true, config: { maxLength: 20000 } }]}\n    …\n  />\n</FieldServicesProvider>`,
};
