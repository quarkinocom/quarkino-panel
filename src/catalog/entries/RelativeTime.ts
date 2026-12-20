import type { CatalogMeta } from "../types";

export const relativeTimeEntry: CatalogMeta = {
  name: "RelativeTime",
  importPath: "@/components/ui/relative-time",
  sourcePath: "src/components/ui/relative-time.tsx",
  kind: "primitive",
  summary: "A moment, read as a distance, with the exact value still available.",
  whenNotToUse:
    'Where the exact moment is what the reader is acting on — a scheduled run, a deadline someone is typing into a calendar, a legal record — call formatDate or formatDateTime directly and print it: "7 months ago" is not something anybody can quote back to support, and putting it in a title makes the fact reachable rather than present. A date with no time in it, being picked rather than read, is DatePicker. A whole history of moments is AuditTimeline.',
  keywords: [
    "relative time",
    "time ago",
    "last updated",
    "created at",
    "timestamp",
    "how long ago",
    "since",
    "date in a cell",
    "ago",
  ],
  skills: ["i18n", "a11y-rtl", "component-standards"],
  related: ["MissingValue", "AuditTimeline", "NotificationCentre", "DatePicker", "NumberValue"],
  variants: {},
  states: ["default", "empty"],
  props: [
    {
      name: "value",
      type: "string | number | Date | null | undefined",
      required: true,
      description:
        "The instant, as the server sent it. null or undefined is a record that has no such moment and renders as a MissingValue — and the type is a union with `absent`, so a caller whose value can be null gets a type error until they say which absence it is.",
    },
    {
      name: "absent",
      type: "string",
      description:
        "Which absence an empty value is, in words, already translated. Required by the type whenever `value` can be null.",
    },
    {
      name: "now",
      type: "number",
      description:
        'Read the distance from this instant instead of from the clock. Two callers need it, and both are about determinism rather than time: a fixture wants a fixed reading, or the committed screenshot says "5 days ago" today and the page says "6 days ago" tomorrow; and a server-rendered page can pass its own instant down so both sides compute the same string. Where the caller renders a component that renders a time — a timeline, an inbox, a dashboard card — the same instant goes in through ClockProvider from @/hooks/useNow instead, and this prop wins over it the way a dir attribute wins over DirectionProvider.',
    },
    {
      name: "precision",
      type: '"day" | "minute"',
      default: '"minute"',
      description: "How much of the exact value the title carries. `day` omits the time of day.",
    },
  ],
  example: `<RelativeTime value={row.updatedAt} absent={t("never-updated")} />`,
};
