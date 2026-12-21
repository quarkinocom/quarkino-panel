import type { Answer, Body } from "@/lib/api/shapes";
import type { Chip, Reading } from "@/lib/pages/binding";

export type Workflow = Answer<"getOrderWorkflow">;
type Loose = Workflow["states"][number];
type LooseMove = Workflow["transitions"][number];
export type Effect = Workflow["effects"][number];
export type SentState = Body<"saveOrderWorkflowState">;
export type SentMove = Body<"saveOrderWorkflowTransition">;

/** The contract promises no part of either, and one without a key cannot be named. */
export type State = Loose & { key: string };
export type Move = LooseMove & { key: string; fromKey: string; toKey: string };

const byOrder = (a: { sortOrder?: number }, b: { sortOrder?: number }) =>
  (a.sortOrder ?? 0) - (b.sortOrder ?? 0);

export const statesIn = ({ states }: Workflow): State[] =>
  states.filter((one): one is State => Boolean(one.key)).toSorted(byOrder);
export const movesIn = ({ transitions }: Workflow): Move[] =>
  transitions
    .filter((one): one is Move => Boolean(one.key && one.fromKey && one.toKey))
    .toSorted(byOrder);

export const nameIn = (states: readonly State[], key: string) =>
  states.find((one) => one.key === key)?.name || key;

export const CATEGORIES = [
  "PENDING",
  "PROCESSING",
  "COMPLETED",
  "CANCELLED",
  "REFUNDED",
] as const satisfies readonly SentState["category"][];

const TONES = {
  PENDING: "warning",
  PROCESSING: "info",
  COMPLETED: "success",
  CANCELLED: "danger",
  REFUNDED: "neutral",
} as const satisfies Record<SentState["category"], Chip["tone"]>;

export const categoryOf = (state: State | undefined) =>
  CATEGORIES.find((one) => one === state?.category);

export const categoryChip = (state: State, { words }: Reading): Chip | null => {
  const known = categoryOf(state);
  if (known) return { label: words(`category.${known}`), tone: TONES[known] };
  return state.category ? { label: state.category, tone: "neutral" } : null;
};

const FLAGS = [
  "isInitial",
  "isEntry",
  "paid",
  "fulfilled",
  "stockCommitted",
  "isTerminal",
] as const;

export const flagChips = (state: State, { words }: Reading): Chip[] =>
  FLAGS.filter((flag) => state[flag]).map((flag) => ({
    label: words(`flag.${flag}`),
    tone: "neutral",
  }));

/** Who sets a move off. One nobody may press is the system's own. */
export const whoChips = ({ allowAdmin, allowCustomer }: Move, { words }: Reading): Chip[] => {
  const who: Chip[] = [
    ...(allowAdmin ? [{ label: words("by-operator"), tone: "info" as const }] : []),
    ...(allowCustomer ? [{ label: words("by-customer"), tone: "info" as const }] : []),
  ];
  return who.length > 0 ? who : [{ label: words("by-system"), tone: "neutral" }];
};

export const timerWords = ({ autoAfterMinutes: minutes }: Move, { words }: Reading) =>
  !minutes
    ? null
    : minutes % 60 === 0
      ? words("after-hours", { count: minutes / 60 })
      : words("after-minutes", { count: minutes });

/** When a thing on the server's list happens, by where its key puts it. */
export const PHASES = ["guard", "pre", "effect", "post"] as const;
export type Phase = (typeof PHASES)[number];
export const phaseOf = ({ key = "", kind }: Effect): Phase | undefined =>
  PHASES.find((phase) => phase === kind?.toLowerCase()) ??
  PHASES.find((phase) => key.startsWith(`${phase}.`));

export const effectsOf = ({ guardKeys, preEffectKeys, effectKeys, postEffectKeys }: Move) =>
  [guardKeys, preEffectKeys, effectKeys, postEffectKeys].flatMap((keys) => keys ?? []);
