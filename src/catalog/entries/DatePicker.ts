import type { CatalogMeta } from "../types";

export const datePickerEntry: CatalogMeta = {
  name: "DatePicker",
  importPath: "@/components/ui/date-picker",
  sourcePath: "src/components/ui/date-picker.tsx",
  kind: "primitive",
  summary: "A date or range, in whatever calendar the locale implies.",
  whenNotToUse:
    "A time of day is TimePicker — a calendar system does not affect a clock, and the two are separate fields because one control collecting both has to decide a timezone that neither backend states. For a month or a year alone, this is more control than the question needs.",
  keywords: ["calendar", "date", "jalali", "gregorian", "range", "day", "picker"],
  skills: ["i18n", "a11y-rtl", "component-standards"],
  related: ["Calendar", "Combobox", "Popover"],
  // `marks` is an axis rather than a documented prop because the surface it
  // changes is one a gate opens: the grid lives behind the trigger, so a
  // reader who does not click never sees a day cell at all.
  // `weekday` is deliberately not an axis: it changes the trigger and
  // not the surface, and `variantBorne` below holds every axis to changing
  // the surface — the gate said so, measuring two identical popovers.
  variants: { mode: ["single", "range"], marks: ["none", "shown"] },
  states: ["default", "focus-visible", "filled", "invalid", "required", "disabled"],
  // The grid is behind the trigger, and until recently **nothing had ever opened
  // it**: six states and two combinations of the same shut button, and the
  // component's entire substance — the month, the weekday header, the day
  // cells, the selection — drawn by no gate at all. `variantBorne` rather than
  // `states`, because what the new axis changes is a surface that differs by
  // *variant*: the marked grid and the unmarked one are the same state.
  //
  // `filled` and not `default` for a reason worth keeping: with nothing
  // selected, a single grid and a range grid are the same picture, so a
  // baseline taken on `default` would report two combinations that work as
  // indistinguishable (the rule, doing its job on the wrong state).
  overlay: {
    open: "click",
    variantBorne: "filled",
  },
  formControl: {
    notApplicable: {
      overflow:
        "A formatted date is bounded by the locale's longest month name. No length here comes from what a person typed, in either calendar.",
    },
  },
  props: [
    {
      name: "value",
      type: "string | null | { from, to }",
      required: true,
      description:
        "An ISO YYYY-MM-DD day, in both calendars. The calendar is a presentation; storing the presentation is how a date comes back a day out.",
    },
    {
      name: "mode",
      type: '"single" | "range"',
      default: '"single"',
      description:
        "Range tracks two ends as a band that previews under the pointer and the focus, draws two months from `sm`, and says the next step and the length in a status line.",
    },
    {
      name: "min / max / isDisabled",
      type: "string · string · (isoDay) => boolean",
      description:
        "Which days may be chosen — Calendar's, handed to the grid unchanged. A refused day is `aria-disabled`, struck through, and stepped over by the arrow keys.",
    },
    {
      name: "weekday",
      type: '"long" | "short"',
      description:
        "Single mode: the weekday beside the chosen date, placed where the locale puts it. Under fa, «سه‌شنبه ۳۱ شهریور ۱۴۰۵».",
    },
    {
      name: "presets",
      type: "RangePreset[]",
      default: "today, last 7, last 30, this month",
      description:
        "Range mode's quick ranges, computed in the display calendar — this month is Farvardin under fa. `[]` offers none; `useDefaultRangePresets()` is the base's four, to extend rather than re-translate. Choosing one applies and closes.",
    },
    {
      name: "weekend",
      type: "boolean",
      default: "false",
      description:
        "Marks the locale's weekend, asked of Intl: Friday under fa, Saturday and Sunday under en.",
    },
  ],
  example: `<FormField label="Starts">\n  <DatePicker value={date} onValueChange={setDate} />\n</FormField>`,
};
