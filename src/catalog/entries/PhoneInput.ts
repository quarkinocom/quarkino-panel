import type { CatalogMeta } from "../types";

export const phoneInputEntry: CatalogMeta = {
  name: "PhoneInput",
  importPath: "@/components/ui/phone-input",
  sourcePath: "src/components/ui/phone-input.tsx",
  kind: "primitive",
  summary: "A phone number assembled from a dialling code and a national number, stored canonical.",
  whenNotToUse:
    "Inside a SchemaForm, nowhere: the PHONE type already renders this through PhoneField, which parses the stored value and reads the offered codes out of the field's config — importing it beside the registry is how a second phone control happens. For an extension or a short code there is no country and the canonical form would invent one; that is an Input. And it does not validate: it keeps the shape canonical and converts the digits, while whether six digits are enough is the form's rule, not the control's.",
  keywords: [
    "phone",
    "telephone",
    "mobile",
    "number",
    "dialling code",
    "country code",
    "e164",
    "tel",
    "hand-written form",
  ],
  skills: ["component-standards", "schema-forms", "a11y-rtl", "i18n"],
  related: ["PhoneField", "Input", "NativeSelect", "MaskedInput", "FormField"],
  variants: {},
  states: [
    "default",
    "focus-visible",
    "filled",
    "invalid",
    "required",
    "disabled",
    "read-only",
    "overflow",
  ],
  formControl: {},
  props: [
    {
      name: "value",
      type: "string",
      required: true,
      description:
        "The canonical value: `+<code><national>` with nothing between, or empty. A value whose code is not in the offered list keeps its digits and shows the first code — the honest reading of a record written under a different list.",
    },
    {
      name: "onChange",
      type: "(value: string) => void",
      required: true,
      description:
        "Called with the canonical value — Latin digits whatever the keyboard sent, separators dropped, a trunk `0` dropped (`0912…` under +98 is `+98912…`; not under the codes in `KEEPS_LEADING_ZERO`, such as +39), and the selected code pasted into the number (`+98…`, `0098…`) kept once. The field shows what was typed until it is left. Emptying the digits sends the empty string, never a bare dialling code.",
    },
    {
      name: "codes",
      type: "readonly string[]",
      description:
        "The dialling codes offered, `+`-prefixed. Absent or empty falls back to a short overridable list; which countries a product serves is a fork's decision, so the base never ships a full one.",
    },
    {
      name: "label",
      type: "string",
      required: true,
      description:
        "Names the dialling-code half, which is its own control — the field's label reaches only the number through FormField, and an unnamed select announces as an unlabelled combo box.",
    },
    {
      name: "readOnly",
      type: "boolean",
      description:
        "The number takes the platform's own readonly — schema-forms' first shape — and the code renders as the same read-only input SELECT uses, so both halves keep their tab stop and neither fades. Falls back to FormField's readOnly when unset, so the two halves cannot disagree with the field.",
    },
    {
      name: "disabled",
      type: "boolean",
      description: "The form's claim, not the server's — see readOnly for the other one.",
    },
  ],
  example: `const [phone, setPhone] = React.useState("");

<FormField label={t("phone")}>
  <PhoneInput value={phone} onChange={setPhone} label={t("dialling-code")} />
</FormField>`,
};
