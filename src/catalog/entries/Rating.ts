import type { CatalogMeta } from "../types";

export const ratingEntry: CatalogMeta = {
  name: "Rating",
  importPath: "@/components/ui/rating",
  sourcePath: "src/components/ui/rating.tsx",
  kind: "primitive",
  summary: "A score somebody gives, as stars, faces or a numbered scale.",
  whenNotToUse:
    "Not for a value on a finer grain than the marks. A half-step cannot be expressed in aria-checked — the block this was ported from announced star four as chosen while the value was 3.5, so the screen and the screen reader disagreed — and anything with more steps than a reader can count is a Slider, which presents the slider role and carries aria-valuenow. Not for a score somebody reads rather than gives: an average of 4.3 is a reading, and drawing it here would announce a radio group nobody can operate, so that is NumberValue beside a label, or Gauge where the range it is judged against is the point. Not for an ordinary choice among a few options — a rating's marks are an ordered scale, which is why the stars accumulate and why no mark carries a label of its own; a set of options that each need saying are RadioGroup, whose card appearance has room for a sentence. And it does not validate: max is what the caller asked for, whether a rating is required is FormField's, and whether the submitted number is acceptable is the form's report. One cost to plan the layout around: the marks are 44px targets on a coarse pointer and they wrap rather than shrink, so a 0-10 scale is two rows on a phone.",
  keywords: [
    "rating",
    "stars",
    "score",
    "review",
    "satisfaction",
    "survey",
    "feedback",
    "nps",
    "scale",
    "out of five",
  ],
  skills: ["schema-forms", "a11y-rtl", "responsive", "component-standards"],
  related: ["RadioGroup", "Slider", "Gauge", "NumberValue"],
  variants: {
    shape: ["star", "face", "scale"],
    size: ["md", "sm"],
    // The value written beside the marks. `face` already writes its
    // word under the row and ignores it, which is why a face grid under
    // `readout: value` matches the one under `none`.
    readout: ["none", "value"],
  },
  states: [
    "default",
    "hover",
    "focus-visible",
    "filled",
    "invalid",
    "required",
    "overflow",
    "disabled",
    "read-only",
  ],
  formControl: {},
  props: [
    {
      name: "shape",
      type: `"star" | "face" | "scale"`,
      default: `"star"`,
      description:
        "Which mark the scale is drawn with, and it decides more than the glyph: stars accumulate, faces and numbers do not, and a scale starts at zero because zero out of ten is an answer while zero stars is the absence of one.",
    },
    {
      name: "value",
      type: "number | null",
      description:
        "The chosen score, or null for a rating nobody has given. A value that is not one of the marks reads as no selection rather than snapping to the nearest one.",
    },
    {
      name: "max",
      type: "number",
      default: "5",
      description:
        "The highest value, not the number of marks — so max={10} is eleven marks on a scale and ten stars on a star rating.",
    },
    {
      name: "labels",
      type: "string[]",
      description:
        "A word for each mark, in value order, replacing what the mark would say for itself. The words belong to the question: terrible-to-superb and extremely-difficult-to-extremely-easy are not the same scale.",
    },
    {
      name: "lowLabel",
      type: "ReactNode",
      description:
        "What the bottom of the scale means, drawn under the first mark. It mirrors with the row, so it stays under the first mark in both writing directions.",
    },
    {
      name: "readOnly",
      type: "boolean",
      description:
        "The score is shown rather than collected. Read from the surrounding FormField when it is not passed; the group keeps every tab stop and announces aria-readonly, and the binding is what refuses the change.",
    },
    {
      name: "onValueChange",
      type: "(value: number) => void",
      description: "Called with the number that is now chosen. Never called while read-only.",
    },
    {
      name: "size",
      type: '"md" | "sm"',
      default: '"md"',
      description:
        "sm for a rating read in a dense row. The coarse-pointer target does not shrink with it.",
    },
    {
      name: "readout",
      type: "boolean",
      default: "false",
      description:
        "Writes the value beside the marks, 4 out of 5, in the reader's digits. A row of stars is otherwise read by counting it. Ignored by face, which writes its own word under the row.",
    },
  ],
  example: `<Rating shape="face" value={score} onValueChange={setScore} max={5} />`,
};
