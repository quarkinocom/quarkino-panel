import type { FieldBindings } from "@/lib/pages/binding";

/** What is asked about one item: how many are taken back is asked only of one that is. */
export const decisionFields: FieldBindings = {
  outcome: { name: "outcome", values: { accept: "ACCEPTED", reject: "REJECTED" } },
  qty: {
    name: "acceptedQty",
    required: false,
    rules: { min: 1, max: 10000 },
    when: ({ outcome }) => outcome !== "REJECTED",
  },
  why: { name: "rejectedReason", required: false, rules: { maxLength: 1000 } },
};
