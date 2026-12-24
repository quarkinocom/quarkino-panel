import type { CatalogMeta } from "../types";

export const describedFieldsEntry: CatalogMeta = {
  name: "DescribedFields",
  importPath: "@/lib/pages/described-fields",
  sourcePath: "src/lib/pages/described-fields.ts",
  kind: "composed",
  summary:
    "Settings a server describes itself, each name with its kind, bounds, choices and shape, drawn as real controls in a SchemaForm.",
  whenNotToUse:
    "For fields the screen knows at build time, which a page config declares with its words. For rows of free names and values nobody declared, which is RowsField.",
  keywords: [
    "settings",
    "config fields",
    "described",
    "declared",
    "provider",
    "plugin",
    "secret",
    "pattern",
    "dynamic form",
  ],
  skills: ["schema-forms", "security-review", "data-layer", "i18n"],
  related: ["SchemaForm", "RowsField", "LatinTextField", "PasswordInput"],
  variants: {},
  states: ["default", "filled", "invalid", "disabled"],
  props: [
    {
      name: "describedFields(fields, wording, state?)",
      type: "FieldMetadata[]",
      required: true,
      description:
        "The fields as a SchemaForm draws them. A secret is a password box, one held already is not required and says leaving it keeps it; a pattern is held to, and said in the sentence `wording.shape` gives. A `url` kind is a web-address box, and `multiline` gives a text or a secret (a key file) room for its lines. What the server fills in itself is not drawn.",
    },
    {
      name: "describedValues(fields, stored)",
      type: "FormValues",
      required: true,
      description: "What the form opens on. A secret is never among it.",
    },
    {
      name: "describedChanges(fields, values, stored?)",
      type: "Record<string, unknown>",
      required: true,
      description:
        "For a server that lays what it is sent over what it holds: a blank secret is left out and kept, a field emptied that held a value is sent as null, and what the form does not draw is never sent.",
    },
    {
      name: "describedWhole(fields, values, stored)",
      type: "Record<string, unknown>",
      description:
        "For a server that replaces the whole object: what the form does not draw is kept as it was, and what was emptied is taken out.",
    },
    {
      name: "describedRebinds(fields, values, state)",
      type: "NamedField[]",
      description:
        "The held secrets a server asks for again before it saves: every one not typed anew, once a field marked `scopesSecret` differs from what is stored. Such a field also says `wording.rebinds` under it while a secret is held.",
    },
  ],
  example: `const fields = describedFields(answer.configFields, {
  label: ({ name }) => (has(\`field.\${name}\`) ? words(\`field.\${name}\`) : humanised(name)),
  shape: ({ patternMessageKey }) => wordsFor(patternMessageKey),
  kept: words("keep-secret"),
}, { stored: channel.config, holds: (name) => holdsSecret(channel.config, name) });

<SchemaForm fields={fields} defaultValues={describedValues(answer.configFields, channel.config)}
  onSubmit={(values) => save({ config: describedChanges(answer.configFields, values, channel.config) })} />`,
};
