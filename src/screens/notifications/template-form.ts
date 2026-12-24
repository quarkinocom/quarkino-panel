import type { EditorFeature } from "@/components/ui/editor";
import type { Answer, Body } from "@/lib/api/shapes";
import type { FieldMetadata } from "@/lib/forms/types";
import type { Chip, Reading } from "@/lib/pages/binding";
import { FIELD_TYPES } from "@/lib/pages/field-types";
import type { RowsConfig } from "@/lib/pages/rows-field";

import { placeholderOf, variablesOf } from "./notifications";

type Saved = Answer<"getNotificationTemplate">;
type Buttons = NonNullable<Body<"saveNotificationTemplate">["buttons"]>;

/**
 * What the channel holds a message to, as the provider catalogue publishes it:
 * where a body is cut, what one text message holds, how many buttons and how
 * much data in each. `null` in any of them is nothing enforced; the whole is
 * `undefined` while it is not known, and then nothing is said that it would
 * have decided.
 */
export type ChannelLimits = Answer<"listNotificationProviders">["channels"][number]["limits"];

/** The limits of one kind of channel, out of the catalogue. */
export const limitsOf = (
  answer: Answer<"listNotificationProviders">,
  kind: string,
): ChannelLimits | undefined => answer.channels.find((channel) => channel.kind === kind)?.limits;

/** The most buttons a template's request takes, whatever the channel. */
const MOST_BUTTONS = 20;

/**
 * A placeholder, as the server finds one in a button's data: such data has its
 * length only once the message is made, so it is not counted when it is saved.
 */
const PLACEHOLDER = "\\{\\{\\s*[a-zA-Z0-9_]+\\s*\\}\\}";

/**
 * What an email's body may hold: the backend's template sanitiser keeps
 * paragraphs, headings, lists, quotes, rules, preformatted text, links (web,
 * `mailto:` and `tel:`, as the rich-text sanitiser keeps) and bold and
 * italic, and `text-align` only as left, right, centre or justify — so no
 * pictures, no tables, no direction, and of the alignments only the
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
    variableInfo,
  }: Pick<Saved, "supportsButtons" | "channelKind" | "variables" | "variableInfo">,
  { words }: Reading,
  limits?: ChannelLimits,
): FieldMetadata[] => {
  const insert = variablesOf({ variables, variableInfo }).map(({ name, example }) => ({
    key: name,
    label: placeholderOf(name),
    text: placeholderOf(name),
    ...(example ? { description: words("variable-example", { example }) } : {}),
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
    bodyField(channelKind, words, offered, limits),
    ...(supportsButtons ? [buttonsField(words, limits)] : []),
  ];
};

/** A message's buttons, held to as many and as much data as the channel takes. */
function buttonsField(words: Reading["words"], limits: ChannelLimits | undefined): FieldMetadata {
  const most = limits?.buttonsMax ?? undefined;
  const bytes = limits?.buttonDataMaxBytes ?? undefined;
  const help = [
    most !== undefined ? words("buttons-max", { count: most }) : undefined,
    bytes !== undefined ? words("button-data-max", { bytes }) : undefined,
  ].filter((part): part is string => part !== undefined);
  return {
    key: "buttons",
    type: FIELD_TYPES.repeater,
    label: words("buttons"),
    ...(help.length > 0 ? { help: help.join(" ") } : {}),
    required: false,
    config: {
      rows: {
        columns: [
          { name: "text", header: words("button-text"), kind: "text" },
          { name: "url", header: words("button-link"), kind: "text", ltr: true },
          {
            name: "data",
            header: words("button-data"),
            kind: "text",
            ltr: true,
            ...(bytes !== undefined ? { maxBytes: bytes, maxBytesUnless: PLACEHOLDER } : {}),
          },
        ],
        newRow: { text: "" },
        add: words("add-button"),
        max: Math.min(most ?? MOST_BUTTONS, MOST_BUTTONS),
      } satisfies RowsConfig,
    },
  };
}

function bodyField(
  kind: Saved["channelKind"],
  words: Reading["words"],
  offered: Record<string, unknown>,
  limits: ChannelLimits | undefined,
): FieldMetadata {
  const body = { key: "body", label: words("body"), required: true };
  // Where the channel cuts a body, and nothing while that is not known.
  const cut = limits?.bodyMaxChars ? { cutAt: limits.bodyMaxChars } : {};
  switch (kind) {
    case "email":
      return {
        ...body,
        type: FIELD_TYPES.richtext,
        help: words("body-email-help"),
        config: { features: EMAIL_FEATURES, alignments: ["center"], ...offered },
      };
    case "sms":
      return {
        ...body,
        type: FIELD_TYPES.textarea,
        help: words("body-sms-help"),
        // Counted in messages by what one holds, as the channel says; in
        // characters while it has not said.
        config: {
          rows: 5,
          measure: "sms",
          ...(limits?.smsParts ? { smsParts: limits.smsParts } : {}),
          ...cut,
          ...offered,
        },
      };
    case "chat":
      return {
        ...body,
        type: FIELD_TYPES.textarea,
        help: words("body-chat-help"),
        config: { rows: 8, measure: "length", ...cut, ...offered },
      };
    default:
      return {
        ...body,
        type: FIELD_TYPES.textarea,
        help: words("body-line-help"),
        config: { rows: 4, measure: "length", ...cut, ...offered },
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
