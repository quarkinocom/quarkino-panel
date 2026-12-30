import type { Answer, Row } from "@/lib/api/shapes";
import type { Chip, PageParams, Reading, RecordSource } from "@/lib/pages/binding";
import { getMessage } from "@/lib/api/generated/quarkino-operations";

export type Message = Row<"listMessages", "items">;
export type MessageState = Message["state"];
export type Messages = Answer<"listMessages">;

export const STATES: readonly MessageState[] = [
  "base",
  "overridden",
  "outdated",
  "orphaned",
  "invalid",
];

const TONES: Record<MessageState, Chip["tone"]> = {
  base: "neutral",
  overridden: "info",
  outdated: "warning",
  orphaned: "neutral",
  invalid: "danger",
};

export const stateChip = ({ state }: Message, { words }: Reading): Chip => ({
  label: words(`state-${state}`),
  tone: TONES[state],
});

export const isOverridden = ({ override }: Message) => override !== null;

/** What the history and the audit log call the record. */
export const recordId = ({ locale = "", key = "" }: PageParams) => `${locale}:${key}`;

/** A message's own text in its language, or why there is none. */
export const baseText = ({ base, state }: Message, { words }: Reading): string =>
  base ?? words(state === "orphaned" ? "gone" : "falls-back");

export const thisMessage: RecordSource<Message> = { operation: getMessage };

/** Every text writes them in braces: `{min}`. */
export const inBraces = (name: string) => `{${name}}`;

/** `text` with `name` where the cursor stands, or in place of what is selected. */
export const inserted = (text: string, name: string, from: number, to: number) =>
  text.slice(0, from) + inBraces(name) + text.slice(to);
