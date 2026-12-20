import type { CatalogMeta } from "../types";

export const shebaInputEntry: CatalogMeta = {
  name: "ShebaInput",
  importPath: "@/components/ui/sheba-input",
  sourcePath: "src/components/ui/sheba-input.tsx",
  kind: "primitive",
  summary:
    "An Iranian bank account number (Sheba): IR and 24 digits, grouped, checked with mod 97 and naming the bank.",
  whenNotToUse:
    "Not for an account number outside Iran: this is ISO 13616 with Iran's length fixed and IR drawn as a prefix, and another country's IBAN has another length and shape. Not for a card number, which is CardNumberInput with its own check. The bank it names is a label taken from a dated table, never a decision: a valid Sheba whose code is not in the table names no bank and is still valid, and nothing should be refused on the name. It checks that the digits are consistent, not that the account exists; that is the bank's inquiry, through the backend.",
  keywords: [
    "sheba",
    "iban",
    "bank account number",
    "account number",
    "payout account",
    "IR",
    "bank name",
    "mod 97",
  ],
  skills: ["schema-forms", "a11y-rtl", "i18n", "security-review"],
  related: ["MaskedInput", "Input", "FormField"],
  variants: {},
  states: [
    "default",
    "focus-visible",
    "partial",
    "filled",
    "invalid",
    "required",
    "disabled",
    "read-only",
  ],
  formControl: {
    notApplicable: {
      overflow:
        "A Sheba is always 24 digits after IR, so the longest value is the only value and the box is sized for it.",
    },
  },
  props: [
    {
      name: "value",
      type: "string",
      required: true,
      description:
        "IR and the digits typed so far, or an empty string. What a form stores: never the spaces that are drawn.",
    },
    {
      name: "onValueChange",
      type: "(value: string) => void",
      required: true,
      description:
        "Called with IR and the digits. A paste of a whole Sheba, with or without IR, spaces or Persian digits, arrives cleaned.",
    },
    {
      name: "readOnly / disabled / invalid",
      type: "boolean",
      description:
        "As on MaskedInput. The component also marks the field invalid itself once all 24 digits are in and the check fails, and not before.",
    },
  ],
  example: `const [sheba, setSheba] = React.useState("");

<FormField label={t("payout-account")}>
  <ShebaInput value={sheba} onValueChange={setSheba} />
</FormField>`,
};
