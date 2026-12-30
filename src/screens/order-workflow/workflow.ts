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

/** The states, moves and handlers the server ships, which the panel has words for. */
const SHIPPED_STATES = [
  "draft",
  "pending_payment",
  "paid",
  "handed_to_courier",
  "shipped",
  "out_for_delivery",
  "delivered",
  "cancelled",
  "refunded",
] as const;
/**
 * The moves the server ships, by key, with the label it ships them under. The
 * server sends no key for a label, so a label still the shipped one is the only
 * sign nobody renamed the move; any other is the operator's and is shown as is.
 */
export const SHIPPED_MOVES: Readonly<Record<string, string>> = {
  finalise_draft: "Order finalised",
  abandon_draft: "Draft abandoned",
  settle_payment: "Payment received",
  hand_to_courier: "Handed to the courier",
  ship: "Shipped",
  out_for_delivery: "Out for delivery",
  deliver: "Delivered",
  cancel_unpaid: "Order cancelled",
  cancel_paid: "Order cancelled",
  refund: "Order refunded",
};
const SHIPPED_HANDLERS = [
  "effect.activate_subscription",
  "effect.cancel_subscription",
  "effect.confirm_coupon_redemptions",
  "effect.count_coupon_usage",
  "effect.create_shipment",
  "effect.credit_cashback",
  "effect.issue_invoice",
  "effect.mark_paid",
  "effect.mark_pieces_sold",
  "effect.mark_refunded",
  "effect.mark_refunded_if_paid",
  "effect.record_cancellation",
  "effect.refund_to_wallet",
  "effect.release_coupon_redemptions",
  "effect.release_reservations",
  "effect.release_slot_booking",
  "effect.release_wallet_hold",
  "effect.restock_pieces",
  "effect.return_stock",
  "effect.revoke_downloads",
  "effect.settle_wallet_hold",
  "effect.snapshot_tracking",
  "guard.customer_confirmed",
  "guard.not_dispatched",
  "guard.payment_settled",
  "guard.payment_unsettled",
  "post.authorise_mandate",
  "post.fetch_tracking",
  "post.grant_downloads",
  "post.notify",
  "post.notify_ops",
  "pre.refund_payment",
] as const;
const SHIPPED_EVENTS = [
  "order.confirmation",
  "order.paid.ops",
  "order.handed_to_courier",
  "order.shipped",
  "order.out_for_delivery",
  "order.delivered",
  "order.cancelled",
] as const;

const known = (list: readonly string[], key: string) => list.includes(key);
/** A message key from a server key: its dots would nest. */
const slug = (key: string) => key.replaceAll(".", "-");

/**
 * What a state is called. A state the server ships keeps its `nameKey` until
 * someone renames it, and then the panel's word for it would hide the new name.
 */
export const stateName = (state: Pick<State, "key" | "name" | "nameKey">, { words }: Reading) =>
  known(SHIPPED_STATES, state.key) && state.nameKey === `order_state.${state.key}`
    ? words(`state.${state.key}`)
    : state.name || state.key;

/** What a move is called: the panel's word for a shipped move nobody renamed. */
export const moveName = (move: Pick<Move, "key" | "label">, { words }: Reading) =>
  Object.hasOwn(SHIPPED_MOVES, move.key) && SHIPPED_MOVES[move.key] === move.label
    ? words(`move.${move.key}`)
    : move.label || move.key;

/** A handler a move names, with the argument after its colon (`post.notify:order.shipped`). */
export const handlerName = (named: string, { words }: Reading) => {
  const colon = named.indexOf(":");
  const key = colon < 0 ? named : named.slice(0, colon);
  const argument = colon < 0 ? "" : named.slice(colon + 1);
  if (!known(SHIPPED_HANDLERS, key)) return named;
  const handler = words(`handler.${slug(key)}`);
  if (!argument) return handler;
  const event = known(SHIPPED_EVENTS, argument) ? words(`event.${slug(argument)}`) : argument;
  return words("handler-with-event", { handler, event });
};

/** What a handler does, in the panel's words when it is one the server ships. */
export const handlerHelp = (key: string, description: string | undefined, { words }: Reading) =>
  known(SHIPPED_HANDLERS, key) ? words(`handler-help.${slug(key)}`) : description;

export const nameIn = (states: readonly State[], key: string, reading: Reading) => {
  const state = states.find((one) => one.key === key);
  return state ? stateName(state, reading) : key;
};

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

/** The two moves every draft of the order desk needs: the server lets neither go. */
const DRAFT_MOVES: readonly string[] = ["abandon_draft", "finalise_draft"];
export const canGo = ({ key }: Pick<Move, "key">) => !DRAFT_MOVES.includes(key);

/** The effect that decides how long a paid order's amount can be edited. */
export const ISSUES_INVOICE = "effect.issue_invoice";

/** What a problem is about, out of the detail that names it by key: a state, or a move. */
export const subjectOf = (
  detail: string | undefined,
  states: readonly State[],
  moves: readonly Move[],
): { state: State } | { move: Move } | null => {
  const state = states.find(({ key }) => key === detail);
  if (state) return { state };
  const move = moves.find(({ fromKey, toKey }) => `${fromKey}→${toKey}` === detail);
  return move ? { move } : null;
};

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

/** When a thing on the server's list happens. */
export const PHASES = ["guard", "pre", "effect", "post"] as const;
export type Phase = (typeof PHASES)[number];
export const phaseOf = ({ kind }: Effect): Phase | undefined =>
  PHASES.find((phase) => phase === kind);

export const effectsOf = ({ guardKeys, preEffectKeys, effectKeys, postEffectKeys }: Move) =>
  [guardKeys, preEffectKeys, effectKeys, postEffectKeys].flatMap((keys) => keys ?? []);
