import type { CatalogMeta } from "../types";

export const mediaFieldEntry: CatalogMeta = {
  name: "MediaField",
  importPath: "@/components/fields",
  sourcePath: "src/components/fields/MediaField.tsx",
  kind: "composed",
  summary: "Files, dropped or chosen, checked against the policy the field carries.",
  whenNotToUse:
    "For a URL pointing at somebody else's image. That is a URL field — this uploads, and it enforces a policy the server issued. For a drop surface with no policy behind it, on a screen rather than in a form, DropZone is the surface on its own; this is that plus the policy, the queue and the per-file refusal.",
  keywords: [
    "image",
    "upload",
    "file",
    "media",
    "gallery",
    "album",
    "video",
    "attachment",
    "policy",
    "drag and drop",
    "drop files here",
  ],
  skills: [
    "schema-forms",
    "security-review",
    "component-standards",
    "a11y-rtl",
    "performance-budget",
  ],
  related: ["SchemaForm", "StatusChip", "DropZone"],
  variants: {},
  states: ["default", "filled", "invalid", "required", "disabled", "read-only", "overflow"],
  formControl: {},
  props: [
    {
      name: "field",
      type: "FieldMetadata",
      required: true,
      description:
        "The server's description. The upload policy, the resource to search and the vocabulary to read all come out of `config`.",
    },
  ],
  example: `<FieldServicesProvider services={{ upload, search, taxonomy }}>\n  <SchemaForm fields={metadata.fields} … />\n</FieldServicesProvider>`,
};
