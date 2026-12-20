import type { CatalogMeta } from "../types";

export const cardNumberInputEntry: CatalogMeta = {
  name: "CardNumberInput",
  importPath: "@/components/ui/card-number-input",
  sourcePath: "src/components/ui/card-number-input.tsx",
  kind: "primitive",
  summary:
    "A bank card number: sixteen digits in fours, Luhn-checked when complete, naming the issuing bank, and shown only in part when read-only.",
  whenNotToUse:
    "Not for taking a payment: a card number that is charged belongs in the payment provider's own hosted field, never in a panel's form, because the panel would then hold the full number. This is for a card as a record, such as a refund destination. Not for a Sheba, which is ShebaInput. The bank it names is a label from a dated table, never a decision. It checks the Luhn digit, not that the card exists or is open.",
  keywords: [
    "card number",
    "bank card",
    "debit card",
    "luhn",
    "refund card",
    "cc-number",
    "masked card",
    "issuing bank",
    "card",
  ],
  skills: ["schema-forms", "security-review", "a11y-rtl", "i18n"],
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
        "A card number here is always sixteen digits, so the longest value is the only value and the box is sized for it.",
    },
  },
  props: [
    {
      name: "value",
      type: "string",
      required: true,
      description: "The digits typed so far, in Latin. Keep it in state only until it is sent.",
    },
    {
      name: "onValueChange",
      type: "(value: string) => void",
      required: true,
      description:
        "Called with Latin digits and no spaces. A paste with spaces, dashes or Persian digits arrives cleaned.",
    },
    {
      name: "readOnly",
      type: "boolean",
      description:
        "Shows only the first six digits and the last four, as PCI DSS allows a screen to. Still focusable and selectable.",
    },
  ],
  example: `const [card, setCard] = React.useState("");

<FormField label={t("refund-card")}>
  <CardNumberInput value={card} onValueChange={setCard} />
</FormField>`,
};
