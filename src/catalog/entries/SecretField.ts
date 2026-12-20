import type { CatalogMeta } from "../types";

export const secretFieldEntry: CatalogMeta = {
  name: "SecretField",
  importPath: "@/components/ui/secret-field",
  sourcePath: "src/components/ui/secret-field.tsx",
  kind: "primitive",
  summary:
    "A stored secret the server never sends back: the field says one exists, typing replaces it, and leaving it alone sends nothing.",
  whenNotToUse:
    "Not PasswordInput, which is for a password the operator is typing to sign in or to choose, and has nothing stored behind it. Not MaskedInput, which is a format template (a card number drawn through `#### ####`) and hides nothing. Not SecretReveal: a secret the server will show on request is displayed rather than replaced. And not inside a SchemaForm registry, because neither backend declares a secret field type; a fork that grows one registers this there itself. Build the payload with `withSecret`, because an empty string sent to these endpoints erases the stored value.",
  keywords: [
    "secret",
    "password",
    "credential",
    "write-only",
    "stored",
    "keep current",
    "api key",
    "replace secret",
  ],
  skills: ["security-review", "schema-forms", "component-standards", "a11y-rtl"],
  related: ["PasswordInput", "MaskedInput", "SecretReveal", "SecretOnce", "FormField"],
  variants: {},
  states: ["default", "empty", "filled", "invalid", "required", "disabled", "overflow"],
  formControl: {},
  props: [
    {
      name: "stored",
      type: "boolean",
      description:
        "Whether the server holds a value. It never sends the value, only that one exists, and the field says so.",
    },
    {
      name: "value",
      type: "string | undefined",
      description:
        'The replacement typed so far. `undefined` means keep what is stored, and clearing the box returns to it: it is never `""`, which would erase the stored value.',
    },
    {
      name: "onChange",
      type: "(value: string | undefined) => void",
      description: "Called with the replacement, or `undefined` once the box is empty again.",
    },
  ],
  example: `const [pass, setPass] = useState<string | undefined>();\n<FormField label="SMTP password">\n  <SecretField stored value={pass} onChange={setPass} />\n</FormField>\n// withSecret(payload, "pass", pass) leaves the key out while pass is undefined`,
};
