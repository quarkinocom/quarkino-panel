import { getOrderWorkflow } from "../generated/quarkino-operations.ts";
import type { Answer } from "../shapes.ts";
import { ok, type FixtureAnswer } from "./screen-answers.ts";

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
      guardKeys: ["guard.payment_unsettled"],
      effectKeys: ["effect.release_reservations"],
      postEffectKeys: ["post.notify:order.cancelled"],
    }),
  ],
  effects: [
    {
      key: "guard.payment_unsettled",
      kind: "GUARD",
      description: "No payment has settled on the order.",
    },
    {
      key: "effect.mark_paid",
      kind: "EFFECT",
      description: "Records the settlement on the order.",
    },
    {
      key: "effect.issue_invoice",
      kind: "EFFECT",
      description: "Issues the order's stored invoice, once.",
    },
    {
      key: "effect.release_reservations",
      kind: "EFFECT",
      description: "Returns held pieces to stock.",
    },
    {
      key: "effect.snapshot_tracking",
      kind: "EFFECT",
      description: "Carries the tracking code and delivery estimate onto the order.",
    },
    { key: "post.notify", kind: "POST", description: "Sends the customer the event it names." },
  ],
  problems: [],
});

export function orderWorkflowAnswers(): FixtureAnswer[] {
  const workflow = seedWorkflow();
  return [[getOrderWorkflow, () => ok(workflow)]];
}
