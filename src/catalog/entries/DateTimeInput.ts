import type { CatalogMeta } from "../types";

export const dateTimeInputEntry: CatalogMeta = {
  name: "DateTimeInput",
  importPath: "@/components/ui/datetime-input",
  sourcePath: "src/components/ui/datetime-input.tsx",
  kind: "composed",
  summary: "A day and a time of day, chosen together and held as one wall-clock value.",
  whenNotToUse:
    "A day alone is DatePicker and a time alone is TimePicker. A span between two moments is two of these, or a DatePicker in range mode when only days matter. The value is `YYYY-MM-DDTHH:mm` with no zone and no offset: it is the day and the clock reading a person chose, and which zone that clock is in is the product's decision, applied once in the adapter. Do not send it to a server as an instant without that step.",
  keywords: ["datetime", "date", "time", "schedule", "moment", "timestamp", "calendar", "clock"],
  skills: ["schema-forms", "component-standards", "a11y-rtl", "i18n"],
  related: ["DatePicker", "TimePicker", "DateField", "FormField"],
  variants: {},
  states: ["default", "focus-visible", "filled", "invalid", "required", "disabled", "read-only"],
  formControl: {
    notApplicable: {
      overflow:
        "Both halves are fixed-width readings (a day and a clock time) that the two triggers size for, so there is no value that can be longer than the box.",
    },
  },
  props: [
    {
      name: "value / onChange",
      type: "string | null",
      required: true,
      description:
        "Reported only once both halves are chosen. While one half is missing the control keeps what was chosen on screen and reports `null`, so a required field stays unsatisfied.",
    },
    {
      name: "min / max / minuteStep",
      type: "string / string / number",
      description: "Bounds as ISO days, and the minute grid of the time column.",
    },
  ],
  example: `<FormField label={t("starts-at")}>\n  <DateTimeInput value={startsAt} onChange={setStartsAt} />\n</FormField>`,
};
