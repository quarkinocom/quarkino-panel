import type { CatalogMeta } from "../types";

export const nationalIdInputEntry: CatalogMeta = {
  name: "NationalIdInput",
  importPath: "@/components/ui/national-id-input",
  sourcePath: "src/components/ui/national-id-input.tsx",
  kind: "primitive",
  summary:
    "An Iranian national ID: ten digits in the card's 3-6-1 grouping, drawn in the reader's digits and checked.",
  whenNotToUse:
    "Not for an identity number outside Iran, whose length and check differ. Not for a company's national identifier (شناسهٔ ملی), which is eleven digits with a different check. It confirms the check digit, not that the person exists: that is a registry inquiry through the backend. What it stores is ten Latin digits as a string, never a number, because the leading zeros are part of the ID.",
  keywords: [
    "national id",
    "national code",
    "کد ملی",
    "identity number",
    "citizen id",
    "check digit",
    "iran",
    "identity",
    "citizen",
  ],
  skills: ["schema-forms", "a11y-rtl", "i18n", "security-review"],
  related: ["MaskedInput", "ShebaInput", "FormField"],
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
        "A national ID is always ten digits, so the longest value is the only value and the box is sized for it.",
    },
  },
  props: [
    {
      name: "value",
      type: "string",
      required: true,
      description: "The digits typed so far, in Latin, leading zeros kept. Never a number.",
    },
    {
      name: "onValueChange",
      type: "(value: string) => void",
      required: true,
      description:
        "Called with Latin digits and no hyphens. A paste in Persian digits or with separators arrives cleaned.",
    },
    {
      name: "readOnly / disabled / invalid",
      type: "boolean",
      description:
        "As on MaskedInput. The field also marks itself invalid once all ten digits are in and the check digit is wrong, and not before.",
    },
  ],
  example: `const [nationalId, setNationalId] = React.useState("");

<FormField label={t("national-id")}>
  <NationalIdInput value={nationalId} onValueChange={setNationalId} />
</FormField>`,
};
