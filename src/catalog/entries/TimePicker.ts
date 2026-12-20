import type { CatalogMeta } from "../types";

export const timePickerEntry: CatalogMeta = {
  name: "TimePicker",
  importPath: "@/components/ui/time-picker",
  sourcePath: "src/components/ui/time-picker.tsx",
  kind: "primitive",
  summary: "A time of day, typed into the platform's field or chosen from three columns.",
  whenNotToUse:
    "A duration is a number and a unit, not a clock — 90 minutes has no meridiem. A day belongs to DatePicker, and an instant is both: render them as two fields, because one control that collects a date and a time has to decide a timezone and neither backend states one.",
  keywords: ["time", "clock", "hour", "minute", "schedule", "picker", "meridiem", "am", "pm"],
  skills: ["i18n", "a11y-rtl", "component-standards"],
  related: ["DatePicker", "Popover", "Input"],
  // `mode` is a real axis and not a size: the two render different elements —
  // typed segments, and a trigger over a popover. Until recently they also read
  // in different locales, because `input` was the browser's native field.
  //
  // `bounds` is an axis because it changes both modes: refused rows in
  // the columns, and a range line under a value outside it.
  variants: { mode: ["picker", "input"], bounds: ["none", "office-hours"] },
  states: ["default", "focus-visible", "filled", "invalid", "required", "disabled", "read-only"],
  // The columns live behind the trigger, so without this the entry is six
  // states of a shut button — the shape, and the reason that rule exists.
  // `filled` rather than `default`: an empty picker highlights nothing, so the
  // selected row, which is most of what the panel *is*, would be in no baseline.
  //
  // Keyed on the state axis rather than `variantBorne`, because only one of the
  // two modes has a surface at all: the typed one opens nothing.
  overlay: {
    open: "click",
    states: ["filled"],
    // `input` has no surface at all: it is typed where it stands. Without
    // this the gate hunts for a trigger in that grid, finds none, and spends
    // its whole budget saying so as a timeout.
    only: { mode: ["picker"] },
  },
  formControl: {
    notApplicable: {
      overflow:
        "A time is four digits and at most a two-letter day period. Nothing here has a length that comes from what a person typed.",
    },
  },
  props: [
    {
      name: "value",
      type: "string | null",
      required: true,
      description:
        "HH:mm on a 24-hour clock, in every locale and both modes. The clock is a presentation; storing the presentation is a twelve-hour error that still parses.",
    },
    {
      name: "mode",
      type: '"picker" | "input"',
      default: '"picker"',
      description:
        "picker opens the panel's own columns; input is typed, an hour and a minute segment in the panel's digits. Both read in the panel's locale — input was the browser's native field until recently, which wrote the browser's.",
    },
    {
      name: "min / max",
      type: "string",
      description:
        "HH:mm, inclusive. A min later than max is a window across midnight. Refused rows in the columns; a value outside is invalid, with the range said under the field.",
    },
    {
      name: "readOnly",
      type: "boolean",
      description:
        "The reading in a read-only Input: still focusable and copyable, and no columns, Now or clear.",
    },
    {
      name: "minuteStep",
      type: "number",
      default: "5",
      description:
        "Minute granularity of the column; must divide 60. It does not constrain the value — a time off the step is kept and highlights its nearest row.",
    },
  ],
  example: `<FormField label="Starts at">\n  <TimePicker value={time} onValueChange={setTime} />\n</FormField>`,
};
