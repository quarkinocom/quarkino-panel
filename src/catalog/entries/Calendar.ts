import type { CatalogMeta } from "../types";

export const calendarEntry: CatalogMeta = {
  name: "Calendar",
  importPath: "@/components/ui/calendar",
  sourcePath: "src/components/ui/calendar.tsx",
  kind: "primitive",
  summary:
    "A month grid on the page, in whatever calendar the locale implies, that can refuse a day.",
  whenNotToUse:
    "Inside a form, a day is DatePicker: a field is a trigger the height of every other field, and a grid this size in a form is a wall. This is for a page whose subject is the month — a scheduling sidebar, a booking screen. Holidays are not built in: they are announced each year, so they arrive as the caller's data through `isDisabled` or `dayMark`.",
  keywords: [
    "calendar",
    "month",
    "inline calendar",
    "date",
    "day",
    "jalali",
    "gregorian",
    "weekend",
    "holiday",
    "disabled days",
    "schedule",
    "booking",
  ],
  skills: ["i18n", "a11y-rtl", "component-standards"],
  related: ["DatePicker", "TimePicker"],
  // Three axes, each a prop a caller sets, and each changes what the grid
  // draws: a second highlighted end and the span between, struck-through days,
  // and the weekend's columns in red.
  variants: {
    mode: ["single", "range"],
    refusal: ["none", "bounded"],
    weekend: ["off", "marked"],
  },
  states: ["default", "focus-visible", "filled"],
  props: [
    {
      name: "value",
      type: "string | null | { from, to }",
      required: true,
      description:
        "An ISO YYYY-MM-DD day, in both calendars — the same value DatePicker holds, because DatePicker draws this.",
    },
    {
      name: "mode",
      type: '"single" | "range"',
      default: '"single"',
      description: "Range tracks two ends and highlights the span.",
    },
    {
      name: "min / max",
      type: "string",
      description:
        "The earliest and latest day that may be chosen, inclusive, as ISO days. The month buttons stop where the bounds do.",
    },
    {
      name: "isDisabled",
      type: "(isoDay: string) => boolean",
      description:
        "Any other day that may not be chosen. It stays in the grid, `aria-disabled` and struck through, and the arrow keys step over it.",
    },
    {
      name: "weekend",
      type: "boolean",
      default: "false",
      description:
        "Marks the locale's weekend, asked of Intl rather than tabulated: Friday under fa, Saturday and Sunday under en.",
    },
    {
      name: "months",
      type: "1 | 2",
      default: "1",
      description:
        "Months side by side from `sm`, stacked below. With two, the days either side of each month are left out, so no day is drawn twice.",
    },
    {
      name: "defaultMonth",
      type: "string",
      description:
        "The month shown when there is no value. Without it the grid opens on today, which is a clock reading and so not in the server's HTML.",
    },
  ],
  example: `<Calendar\n  value={day}\n  onValueChange={setDay}\n  min={today}\n  isDisabled={(day) => closed.has(day)}\n  weekend\n/>`,
};
