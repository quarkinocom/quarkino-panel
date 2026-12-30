import type { Answer, Row } from "@/lib/api/shapes";
import type { Chip, Reading } from "@/lib/pages/binding";
import { shippedName } from "@/lib/pages/shipped";

export type Claim = Answer<"getClaim">["claim"];
export type Item = Row<"listClaims", "claims">;
export type ClaimItem = Claim["items"][number];
export type Reason = Answer<"listClaimReasonsForAdmin">["reasons"][number];

/**
 * The workflow's own keys, as the design names them. The contract says the moves come
 * from workflow rows and does not list them, so these are what the buttons ask for and
 * the server refuses what the workflow does not allow.
 */
export const MOVES = {
  received: "received",
  inspected: "inspected",
  finalised: "finalised",
  rejected: "rejected",
  cancelled: "cancelled",
} as const;

const TONES: Record<string, Chip["tone"]> = {
  raised: "info",
  received: "info",
  inspected: "info",
  finalised: "success",
  rejected: "danger",
  cancelled: "neutral",
};

/** Whoever raised it: by name, else how they are reached. */
export const customerOf = ({ customer }: Pick<Item, "customer">) =>
  customer.name || customer.email || customer.phone || "";

/** The states and reasons the server ships, with the names it ships them under. */
export const SHIPPED_STATES: Readonly<Record<string, string>> = {
  raised: "Raised",
  received: "Goods received",
  inspected: "Inspected",
  finalised: "Finalised",
  rejected: "Rejected",
  cancelled: "Cancelled",
};
const SHIPPED_REASONS: Readonly<Record<string, string>> = {
  withdrawal: "Right of withdrawal",
  damaged: "Arrived damaged",
  not_as_described: "Not as described",
  authenticity: "Authenticity in question",
  wrong_item: "Wrong item sent",
};

/** The state, in the panel's word while it is the shipped one, else the workflow's own name. */
export const stateChip = (
  { stateKey, stateName }: Pick<Item, "stateKey" | "stateName">,
  { words }: Reading,
): Chip => ({
  label: shippedName(words, "state-name", SHIPPED_STATES, stateKey, stateName),
  tone: TONES[stateKey] ?? "neutral",
});

/** A return's reason, by the same rule. */
export const reasonName = (
  { reasonKey, reasonName: name }: { reasonKey: string; reasonName?: string | null },
  { words }: Reading,
) => shippedName(words, "reason-name", SHIPPED_REASONS, reasonKey, name);

/** A reason on the list: one renamed loses its `nameKey`, and is called what it was renamed to. */
export const listedReasonName = (reason: Reason, { words }: Reading) =>
  reason.nameKey
    ? shippedName(words, "reason-name", SHIPPED_REASONS, reason.key, reason.name)
    : reason.name;

/** A return that has been resolved has no move left. */
export const isOpen = (claim: Pick<Item, "resolvedAt">): boolean => !claim.resolvedAt;

export const itemName = (item: Pick<ClaimItem, "title" | "reference">): string =>
  item.reference ? `${item.title} (${item.reference})` : item.title;

export function outcomeChip(item: ClaimItem, { words }: Reading): Chip {
  return item.outcome === "ACCEPTED"
    ? {
        label: words("accepted-of", { count: item.acceptedQty, total: item.requestedQty }),
        tone: "success",
      }
    : item.outcome === "REJECTED"
      ? { label: words("rejected"), tone: "danger" }
      : { label: words("pending"), tone: "warning" };
}
