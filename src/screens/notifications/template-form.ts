import type { EditorFeature } from "@/components/ui/editor";
import type { Answer, Body } from "@/lib/api/shapes";
import type { FieldMetadata } from "@/lib/forms/types";
import type { Chip, Reading } from "@/lib/pages/binding";
import { FIELD_TYPES } from "@/lib/pages/field-types";
import type { RowsConfig } from "@/lib/pages/rows-field";

type Saved = Answer<"getNotificationTemplate">;
type Buttons = NonNullable<Body<"saveNotificationTemplate">["buttons"]>;

const MOST_BUTTONS = 20;

/**
 * The most a free-text SMS carries before the backend cuts it: three GSM
 * parts. `SMS_BODY_BUDGET` in the backend's render contracts; the contract
 * does not state it, so it is written here until it does.
 */
export const SMS_CUT_AT = 480;

/**
 * What an email's body may hold: the backend's template sanitiser keeps
 * paragraphs, headings, lists, quotes, rules, preformatted text, links and
 * bold and italic, and `text-align` only as left, right, centre or justify —
 * so no pictures, no tables, no direction, and of the alignments only the
 * centre, the one both lists share. Anything else the editor could write
 * would be dropped on save.
 */
export const EMAIL_FEATURES: readonly EditorFeature[] = [
  "bold",
  "italic",
  "headings",
  "lists",
  "quote",
  "divider",
  "code-block",
  "link",
  "align",
];

/** A variable as a template names it. */
const placeholder = (name: string) => `{{${name}}}`;

/**
 * The form for one text, drawn for the channel it goes out on — because each
 * renders its body differently, and a form that let somebody write what the
 * channel then throws away would be lying about the message.
 *
 * - **email** is HTML: the full editor, held to what the email sanitiser keeps.
 * - **sms** is one plain paragraph, counted in the messages it is sent as.
 * - **push** and **inbox** are one plain paragraph, under a title.
 * - **chat** is plain text with the messenger markup the backend reads.
 *
 * Every variable the event has is offered from a menu, in the subject and the
 * body, so none is typed from memory.
 */
export const templateFields = (
  {
    supportsButtons,
    channelKind,
    variables,
  }: Pick<Saved, "supportsButtons" | "channelKind" | "variables">,
  { words }: Reading,
): FieldMetadata[] => {
  const insert = variables.map((name) => ({
    key: name,
    label: placeholder(name),
    text: placeholder(name),
  }));
  const offered = insert.length > 0 ? { insert, insertLabel: words("insert-variable") } : {};
  const titled = channelKind === "push" || channelKind === "inbox";
  const unsent = channelKind === "sms" || channelKind === "chat";
  return [
    {
      key: "subject",
      type: FIELD_TYPES.text,
      label: words(titled ? "message-title" : "subject"),
      help: words(unsent ? "subject-unsent" : "subject-help"),
      required: true,
      config: { maxLength: 300, ...offered },
    },
    bodyField(channelKind, words, offered),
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
};

function bodyField(
  kind: Saved["channelKind"],
  words: Reading["words"],
  offered: Record<string, unknown>,
): FieldMetadata {
  const body = { key: "body", label: words("body"), required: true };
  switch (kind) {
    case "email":
      return {
        ...body,
        type: FIELD_TYPES.richtext,
        help: words("body-email-help"),
        config: { features: EMAIL_FEATURES, alignments: ["center"], minHeight: 280, ...offered },
      };
    case "sms":
      return {
        ...body,
        type: FIELD_TYPES.textarea,
        help: words("body-sms-help"),
        config: { rows: 5, measure: "sms", cutAt: SMS_CUT_AT, ...offered },
      };
    case "chat":
      return {
        ...body,
        type: FIELD_TYPES.textarea,
        help: words("body-chat-help"),
        config: { rows: 8, measure: "length", ...offered },
      };
    default:
      return {
        ...body,
        type: FIELD_TYPES.textarea,
        help: words("body-line-help"),
        config: { rows: 4, measure: "length", ...offered },
      };
  }
}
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
