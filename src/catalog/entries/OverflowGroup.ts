import type { CatalogMeta } from "../types";

export const overflowGroupEntry: CatalogMeta = {
  name: "OverflowGroup",
  importPath: "@/components/ui/overflow-group",
  sourcePath: "src/components/ui/overflow-group.tsx",
  kind: "composed",
  summary: "Several peers in the space of a few, with the rest one press away.",
  whenNotToUse:
    "Where everything fits, a row of Badges or Avatars is the whole answer and this adds a control nobody presses. It is not a filter row either: the removable criteria above a list are FilterBar's chips, which say what a query is rather than what a record has. Every item is drawn neutral on purpose — a value that is a state, with a tone that means something, is a StatusChip, which requires its tone and draws a distinct shape per tone. And a set somebody edits is a MultiSelectField or a TaxonomyField; this only shows one.",
  keywords: [
    "avatar stack",
    "plus n more",
    "tag list",
    "category chips",
    "assignees",
    "too many to show",
    "overlapping avatars",
    "overflow count",
    "avatars",
    "overflow",
  ],
  skills: ["ui", "a11y-rtl", "responsive", "component-standards"],
  related: ["Avatar", "Badge", "StatusChip", "Popover", "MissingValue", "MultiSelectField"],
  variants: {
    item: ["tag", "avatar"],
  },
  states: ["default", "empty", "overflow"],
  overlay: {
    open: "click",
    /**
     * Only `overflow`. `default` fits and has no trigger at all, and `empty` is
     * a `MissingValue` — declaring either would be a gesture on a cell with
     * nothing to press.
     */
    states: ["overflow"],
  },
  props: [
    {
      name: "items",
      type: "readonly { label: string; image?: string | null }[]",
      required: true,
      description:
        'The set, in the order it should read. `label` is the thing\'s own name rather than a translated word; `image` is only read by item="avatar", where absent, empty or broken all fall back to initials.',
    },
    {
      name: "item",
      type: '"tag" | "avatar"',
      default: '"tag"',
      description:
        "What each one is drawn as. `tag` is a Badge per item in a row that does not wrap, because a table row cannot grow. `avatar` overlaps them toward the reading direction, with a logical margin rather than a transform — a transform is the half a direction sweep cannot see, and it would fan the stack the wrong way in Persian with no CSS error to show for it.",
    },
    {
      name: "max",
      type: "number",
      default: "3",
      description:
        'How many are drawn before the rest become a count. A remainder of exactly one is drawn instead: "+1" beside three chips takes the same room as the fourth chip and says less.',
    },
    {
      name: "absent",
      type: "string",
      required: true,
      description:
        "Which absence an empty set is, in words, already translated. A row with no categories and a row whose categories were never recorded are different facts, and only the caller knows which this is.",
    },
  ],
  example: `<OverflowGroup
  item="avatar"
  items={row.assignees.map((person) => ({ label: person.name, image: person.avatar }))}
  absent={t("nobody-assigned")}
/>`,
};
