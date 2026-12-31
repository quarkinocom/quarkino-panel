import { restoreHistoryValue } from "@/lib/api/generated/quarkino-operations";
import type { Operation } from "@/lib/api/operations";
import type { Answer, Row } from "@/lib/api/shapes";
import type { PageParams, Reading } from "@/lib/pages/binding";

export type Label = Row<"listLabels", "labels">;
export type LabelOnRecord = Answer<"listLabelsOnRecord">["labels"][number];
export type Remark = Row<"listRemarks", "remarks">;
export type Node = Row<"getTimeline", "nodes">;
export type Change = Row<"getRecordHistory", "changes">;
export type FieldChange = Change["changes"][number];
export type Hit = Answer<"searchChangeHistory">["hits"][number];

/**
 * Which kinds of record have what. The contract names no list of them, and a
 * record of another kind is answered with a 404, so each tab is offered where
 * the server has it.
 */
const TOOLS = {
  timeline: ["order", "case", "entry"],
  remarks: ["order", "entry", "user", "case"],
  history: [
    "user",
    "order",
    "entry",
    "setting",
    "role_assignment",
    "role_capability",
    "claim_item",
    "subscription",
    "address",
    "message_override",
  ],
} as const;
export type Tool = keyof typeof TOOLS;

/** The kinds whose field changes are kept, and can be searched. */
export const TRACKED: readonly string[] = TOOLS.history;

export const toolsOf = (targetType: string): Tool[] =>
  (Object.keys(TOOLS) as Tool[]).filter((tool) =>
    (TOOLS[tool] as readonly string[]).includes(targetType),
  );

const KNOWN = new Set<string>(Object.values(TOOLS).flat());
export const typeName = (targetType: string, { words }: Reading) =>
  KNOWN.has(targetType) ? words(`type-${targetType}`) : targetType;

/** The steps an operator may record by hand, as the server declares them for each kind. */
export const STEPS: Readonly<Record<string, readonly string[]>> = {
  order: ["fulfilment.packed", "fulfilment.handed_to_courier", "note.recorded"],
  case: ["review.documents_received", "note.recorded"],
  entry: ["review.requested", "review.approved", "note.recorded"],
};

/** The kinds the server puts an earlier value back on. */
const RESTORED = ["setting", "message_override"];

/**
 * Putting a value back is refused away from the instance's own organisation, for
 * these kinds are the instance's. The contract does not say it of the operation.
 */
export const restoreValue: Operation = { ...restoreHistoryValue, instanceOnly: "root" };

/** The kinds of record a label can be on that the panel has a word for. */
const OWNERS = [
  "users",
  "orders",
  "entries",
  "cases",
  "submissions",
  "coupons",
  "taxonomies",
  "media",
  "forms",
  "specs",
  "case_documents",
  "ugc",
  "public_profiles",
];
export const ownerName = (owner: string, { words }: Reading) =>
  OWNERS.includes(owner) ? words(`on-${owner}`) : owner;

/** A record page's kind, by the name a label calls it. A kind no label can be on has none. */
const LABELLED: Readonly<Record<string, string>> = {
  order: "orders",
  case: "cases",
  entry: "entries",
  user: "users",
};
export const ownerOf = (targetType: string): string | undefined => LABELLED[targetType];

/** What the label dialog is opened with: the record, and the labels it already carries. */
export interface LabelTarget {
  ownerType: string;
  ownerId: string;
  carried: readonly string[];
}

/** One value to put back: from a search, or from a record's own history. */
export interface Restorable extends PageParams {
  targetType: string;
  targetId: string;
  changeRecordId: string;
  field: string;
  label: string;
  now: string;
  before: string;
}

type Recorded = Pick<
  FieldChange,
  "field" | "label" | "newValue" | "oldValue" | "truncated" | "valuesRecorded"
>;

/** `null` where the server has nothing to put back, or puts nothing of this kind back. */
export function restorable(
  { targetType, targetId, changeRecordId }: Pick<Hit, "targetType" | "targetId" | "changeRecordId">,
  change: Recorded,
  operation: Change["operation"] | undefined,
  { words }: Reading,
): Restorable | null {
  if (!RESTORED.includes(targetType) || !change.valuesRecorded || change.truncated) return null;
  if (operation === "CREATE") return null;
  return {
    targetType,
    targetId,
    changeRecordId,
    field: change.field,
    label: change.label,
    now: change.newValue ?? words("empty-value"),
    before: change.oldValue ?? words("empty-value"),
  };
}
