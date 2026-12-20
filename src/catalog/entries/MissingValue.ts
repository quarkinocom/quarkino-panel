import type { CatalogMeta } from "../types";

export const missingValueEntry: CatalogMeta = {
  name: "MissingValue",
  importPath: "@/components/ui/missing-value",
  sourcePath: "src/components/ui/missing-value.tsx",
  kind: "primitive",
  summary: "A value that is not there, said rather than left blank.",
  whenNotToUse:
    "A whole region with nothing in it is an EmptyState, whose action is required because the next thing to do is create something — this is one value inside a row that is otherwise full, and there is nothing to do about it. A value of zero is not missing: 0 is a fact and gets a NumberValue, and conflating the two makes a working system look broken. A request that failed is an ErrorState, because nobody knows yet whether there is a value.",
  keywords: [
    "no value",
    "em dash",
    "not set",
    "not recorded",
    "blank cell",
    "nothing here",
    "null value",
    "absent",
    "empty",
    "null",
  ],
  skills: ["component-standards", "a11y-rtl", "i18n"],
  related: ["EmptyState", "ErrorState", "NumberValue", "RelativeTime", "CopyableValue"],
  variants: {},
  states: ["default"],
  props: [
    {
      name: "reason",
      type: "string",
      required: true,
      description:
        "Which absence this is, in words, already translated. Required and with no default: the dash says there is nothing here, and this says which of the two things that means — nobody entered one, or nobody recorded whether there was one. A default would ship one English word out of a base whose rule is that every word comes from messages/*.json, and no scanner read a parameter default until one was taught to.",
    },
  ],
  example: `{row.closedAt ? (
  <RelativeTime value={row.closedAt} />
) : (
  <MissingValue reason={t("still-open")} />
)}`,
};
