import type { Answer, Body } from "@/lib/api/shapes";
import type { FieldMetadata } from "@/lib/forms/types";
import type { Chip, Reading } from "@/lib/pages/binding";
import { FIELD_TYPES } from "@/lib/pages/field-types";
import type { RowsConfig } from "@/lib/pages/rows-field";

type Saved = Answer<"getNotificationTemplate">;
type Buttons = NonNullable<Body<"saveNotificationTemplate">["buttons"]>;

const MOST_BUTTONS = 20;

/** The body is written as it is stored. A mail's markup is text here, and nothing draws it. */
export const templateFields = (
  { supportsButtons }: Pick<Saved, "supportsButtons">,
  { words }: Reading,
): FieldMetadata[] => [
  {
    key: "subject",
    type: FIELD_TYPES.text,
    label: words("subject"),
    help: words("subject-help"),
    required: true,
    config: { maxLength: 300 },
  },
  {
    key: "body",
    type: FIELD_TYPES.textarea,
    label: words("body"),
    required: true,
    config: { maxLength: 65536, rows: 12 },
  },
  ...(supportsButtons
    ? [
        {
          key: "buttons",
          type: FIELD_TYPES.repeater,
          label: words("buttons"),
          required: false,
          config: {
            rows: {
              columns: [
                { name: "text", header: words("button-text"), kind: "text" },
                { name: "url", header: words("button-link"), kind: "text", ltr: true },
                { name: "data", header: words("button-data"), kind: "text", ltr: true },
              ],
              newRow: { text: "" },
              add: words("add-button"),
              max: MOST_BUTTONS,
            } satisfies RowsConfig,
          },
        },
      ]
    : []),
];

/** The rows somebody filled in. A link or a value left empty is none. */
export const buttonsOf = (rows: unknown): Buttons =>
  (Array.isArray(rows) ? (rows as Partial<Buttons[number]>[]) : []).flatMap(
    ({ text, url, data }) =>
      text?.trim()
        ? [{ text: text.trim(), ...(url ? { url } : {}), ...(data ? { data } : {}) }]
        : [],
  );

export const stateChip = (
  { isCustomized, fallsBack }: Pick<Saved, "isCustomized" | "fallsBack">,
  { words }: Reading,
): Chip[] => [
  isCustomized
    ? { label: words("customised"), tone: "info" }
    : { label: words("seeded"), tone: "neutral" },
  ...(fallsBack ? [{ label: words("falls-back"), tone: "warning" as const }] : []),
];
