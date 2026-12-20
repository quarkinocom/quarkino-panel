import type { CatalogMeta } from "../types";

export const numberValueEntry: CatalogMeta = {
  name: "NumberValue",
  importPath: "@/components/ui/number-value",
  sourcePath: "src/components/ui/number-value.tsx",
  kind: "primitive",
  summary: "A figure shown short, with the exact value still available.",
  whenNotToUse:
    "Where the exact figure is the content rather than a reading — an invoice line, a balance, anything someone will type back in. Pass compact={false} there, or format it directly.",
  keywords: [
    "number",
    "currency",
    "money",
    "amount",
    "compact",
    "abbreviate",
    "shorten",
    "K",
    "M",
    "metric",
    "percent",
    "thousands",
    "toman",
    "rial",
    "unit",
  ],
  skills: ["i18n", "a11y-rtl", "dataviz"],
  related: ["Badge"],
  variants: {
    kind: ["plain", "currency", "unit", "percent"],
    compact: ["auto", "always", "never"],
  },
  states: ["default", "long"],
  props: [
    {
      name: "value",
      type: "number",
      required: true,
      description: "A number, not a pre-formatted string — the locale decides how it reads.",
    },
    {
      name: "currency",
      type: "string",
      description: "An ISO code. The base never assumes one; a fork's screens pass it.",
    },
    {
      name: "unit",
      type: '"toman"',
      description:
        "A unit that is not an ISO currency. The figure is in the reader's digits and the unit's word follows it. The value is already in this unit: Rial to Toman is the adapter's division, because only it knows which one a field holds. A currency written as a word, such as Rial under fa, also follows the figure.",
    },
    {
      name: "percent",
      type: "boolean",
      default: "false",
      description: "The value is a ratio: 0.11 renders as 11%.",
    },
    {
      name: "compact",
      type: "boolean",
      description:
        "Left unset, anything at or above compactFrom is shortened. Set it to decide either way.",
    },
    {
      name: "compactFrom",
      type: "number",
      default: "10000",
      description: "Below this, shortening makes a number longer rather than clearer.",
    },
    {
      name: "animateChanges",
      type: "boolean",
      default: "false",
      description:
        "Tween the figure when it changes — a live count, a metric that refreshes under the reader. It animates a change and never a mount: counting up from zero shows tens of thousands of figures that were never true and withholds one that was already known. What is announced never moves; only the visible reading is tweened, because a screen reader reciting a number sixty times a second is worse than one that says it once. Deliberately not a variant axis below: a cell whose value never changes cannot demonstrate a transition, and a cell with a timer in it makes the screenshot baseline a function of when it was taken. tests/components/number-value-animation.test.tsx is where it is held instead.",
    },
  ],
  example: `<NumberValue value={20000} currency="USD" />`,
};
