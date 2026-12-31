import {
  deleteOrderWorkflowTransition,
  getOrderWorkflow,
  retireOrderWorkflowState,
  saveOrderWorkflowState,
  saveOrderWorkflowTransition,
} from "../generated/quarkino-operations.ts";
import type { Answer } from "../shapes.ts";
import { ok, refuse, type FixtureAnswer } from "./screen-answers.ts";

export type OrderWorkflow = Answer<"getOrderWorkflow">;
type State = OrderWorkflow["states"][number];
type Transition = OrderWorkflow["transitions"][number];

const state = (
  key: string,
  name: string,
  category: string,
  sortOrder: number,
  more: Partial<State> = {},
): State => ({
  key,
  name,
  nameKey: `order_state.${key}`,
  // Its name in the request's language, and as it was written once somebody named it.
  label: name,
  labelKey: more.nameKey === null ? null : `order_state.${key}`,
  category,
  sortOrder,
  isEntry: false,
  isInitial: false,
  isTerminal: false,
  paid: false,
  fulfilled: false,
  stockCommitted: false,
  customerVisible: true,
  ...more,
});

const move = (
  key: string,
  label: string,
  fromKey: string,
  toKey: string,
  sortOrder: number,
  more: Partial<Transition> = {},
): Transition => ({
  key,
  label,
  localizedLabel: label,
  labelKey: `order_transition.${key}`,
  fromKey,
  toKey,
  sortOrder,
  allowAdmin: true,
  allowCustomer: false,
  autoAfterMinutes: null,
  requiredCapability: "orders:manage",
  guardKeys: [],
  preEffectKeys: [],
  effectKeys: [],
  postEffectKeys: [],
  ...more,
});

const gone = { paid: true, fulfilled: true, stockCommitted: true };

/** The graph an instance starts with, and one state its owner added. */
export const seedWorkflow = (): OrderWorkflow => ({
  version: 7,
  states: [
    state("draft", "Draft", "PENDING", 5, { isEntry: true, customerVisible: false }),
    state("pending_payment", "Awaiting payment", "PENDING", 10, {
      isInitial: true,
      stockCommitted: true,
    }),
    state("paid", "Paid", "PROCESSING", 20, { paid: true, stockCommitted: true }),
    state("at_workshop", "At the workshop", "PROCESSING", 25, {
      nameKey: null,
      paid: true,
      stockCommitted: true,
    }),
    state("handed_to_courier", "Handed to the courier", "PROCESSING", 30, gone),
    state("shipped", "Shipped", "PROCESSING", 40, gone),
    state("out_for_delivery", "Out for delivery", "PROCESSING", 50, gone),
    state("delivered", "Delivered", "COMPLETED", 60, { ...gone, isTerminal: true }),
    state("cancelled", "Cancelled", "CANCELLED", 70, { isTerminal: true }),
    state("refunded", "Refunded", "REFUNDED", 80, { isTerminal: true }),
  ],
  transitions: [
    move("abandon_draft", "Draft abandoned", "draft", "cancelled", 6, {
      requiredCapability: "order_desk:manage",
      effectKeys: ["effect.release_reservations"],
    }),
    move("finalise_draft", "Order finalised", "draft", "pending_payment", 5, {
      requiredCapability: "order_desk:manage",
    }),
    move("settle_payment", "Payment received", "pending_payment", "paid", 10, {
      allowAdmin: false,
      requiredCapability: null,
      effectKeys: ["effect.mark_paid", "effect.issue_invoice"],
      postEffectKeys: ["post.notify:order.confirmation"],
    }),
    move("send_to_workshop", "Send to the workshop", "paid", "at_workshop", 15),
    move("back_from_workshop", "Hand to the courier", "at_workshop", "handed_to_courier", 18),
    move("hand_to_courier", "Hand to the courier", "paid", "handed_to_courier", 20, {
      effectKeys: ["effect.snapshot_tracking"],
      postEffectKeys: ["post.notify:order.handed_to_courier"],
    }),
    move("ship", "Mark as shipped", "handed_to_courier", "shipped", 30),
    move("out_for_delivery", "Send out for delivery", "shipped", "out_for_delivery", 40),
    move("deliver", "Mark as delivered", "out_for_delivery", "delivered", 50),
    move("cancel_unpaid", "Cancel the order", "pending_payment", "cancelled", 60, {
      allowCustomer: true,
      autoAfterMinutes: 2880,
      guardKeys: ["guard.customer_confirmed", "guard.payment_unsettled"],
      effectKeys: ["effect.release_reservations"],
      postEffectKeys: ["post.notify:order.cancelled"],
    }),
  ],
  effects: [
    {
      key: "guard.customer_confirmed",
      kind: "guard",
      description: "Asked for on purpose, and by an operator with the reason why.",
    },
    {
      key: "guard.payment_unsettled",
      kind: "guard",
      description: "No payment has settled on the order.",
    },
    {
      key: "effect.mark_paid",
      kind: "effect",
      description: "Records the settlement on the order.",
    },
    {
      key: "effect.issue_invoice",
      kind: "effect",
      description: "Issues the order's stored invoice, once.",
    },
    {
      key: "effect.release_reservations",
      kind: "effect",
      description: "Returns held pieces to stock.",
    },
    {
      key: "effect.snapshot_tracking",
      kind: "effect",
      description: "Carries the tracking code and delivery estimate onto the order.",
    },
    { key: "post.notify", kind: "post", description: "Sends the customer the event it names." },
  ],
  problems: [],
});

/** What the server says of the graph as it is now. */
const problemsOf = ({ states, transitions }: OrderWorkflow): OrderWorkflow["problems"] =>
  states
    .filter(
      ({ key, isEntry, isInitial }) =>
        !isEntry && !isInitial && !transitions.some(({ toKey }) => toKey === key),
    )
    .map(({ key }) => ({
      code: "unreachable_state",
      detail: key,
      message: `The state ${key} cannot be reached: no move leads into it.`,
      messageKey: "order_workflow.unreachable_state",
    }));

/** The move of a draft that a changed graph would be without. */
const draftMoveLost = ({ states, transitions }: Pick<OrderWorkflow, "states" | "transitions">) => {
  const entry = states.find(({ isEntry }) => isEntry)?.key;
  const initial = states.find(({ isInitial }) => isInitial)?.key;
  if (!entry) return null;
  if (!transitions.some(({ fromKey, toKey }) => fromKey === entry && toKey === initial))
    return "finalise_draft";
  return transitions.some(({ key }) => key === "abandon_draft") ? null : "abandon_draft";
};

export function orderWorkflowAnswers(): FixtureAnswer[] {
  let workflow = seedWorkflow();
  const missing = () =>
    refuse(404, "NOT_FOUND", "order_workflow.not_found", "That is not in the workflow.");
  const change = (next: Partial<OrderWorkflow>) => {
    const whole = { ...workflow, ...next, version: workflow.version + 1 };
    const lost = draftMoveLost(whole);
    if (lost)
      return refuse(
        409,
        "CONFLICT",
        "order_workflow.draft_move_required",
        `Drafts need the move “${lost}”: without it a draft could not be placed or given up, and would keep its pieces.`,
        { move: lost },
      );
    workflow = { ...whole, problems: problemsOf(whole) };
    return ok(workflow);
  };
  /** The same place for one that is there, and the end for one that is not. */
  const put = <One extends { key?: string }>(every: readonly One[], one: One): One[] =>
    every.some(({ key }) => key === one.key)
      ? every.map((old) => (old.key === one.key ? one : old))
      : [...every, one];

  return [
    [getOrderWorkflow, () => ok(workflow)],
    [
      saveOrderWorkflowState,
      ({ body }) => {
        const { key, name, category, sortOrder = 0, ...more } = body as State;
        const nameKey = more.nameKey ?? null;
        const next = state(key!, name!, category!, sortOrder, {
          ...more,
          nameKey,
          label: name,
          labelKey: nameKey,
        });
        return change({ states: put(workflow.states, next) });
      },
    ],
    [
      retireOrderWorkflowState,
      ({ params: { key } }) => {
        if (!workflow.states.some((one) => one.key === key)) return missing();
        if (key === "pending_payment" || key === "delivered")
          return refuse(
            409,
            "CONFLICT",
            "order_workflow.state_in_use",
            "64 order(s) are in this state — move them first.",
          );
        return change({
          states: workflow.states.filter((one) => one.key !== key),
          transitions: workflow.transitions.filter(
            ({ fromKey, toKey }) => fromKey !== key && toKey !== key,
          ),
        });
      },
    ],
    [
      saveOrderWorkflowTransition,
      ({ body }) => {
        const { key, label, fromKey, toKey, sortOrder = 0, ...more } = body as Transition;
        const named = [more.guardKeys, more.preEffectKeys, more.effectKeys, more.postEffectKeys]
          .flatMap((keys) => keys ?? [])
          .find((one) => !workflow.effects.some((known) => known.key === one.split(":")[0]));
        if (named)
          return refuse(
            422,
            "VALIDATION_FAILED",
            "order_workflow.unknown_effect",
            `There is nothing called ${named}.`,
          );
        const next = move(key!, label!, fromKey!, toKey!, sortOrder, more);
        return change({ transitions: put(workflow.transitions, next) });
      },
    ],
    [
      deleteOrderWorkflowTransition,
      ({ params: { key } }) =>
        workflow.transitions.some((one) => one.key === key)
          ? change({ transitions: workflow.transitions.filter((one) => one.key !== key) })
          : missing(),
    ],
  ];
}
