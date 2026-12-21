import type { Answer, Row } from "@/lib/api/shapes";
import type { Chip, Reading } from "@/lib/pages/binding";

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

/** The state, in the workflow's own name for it. */
export const stateChip = ({ stateKey, stateName }: Pick<Item, "stateKey" | "stateName">): Chip => ({
  label: stateName ?? stateKey,
  tone: TONES[stateKey] ?? "neutral",
});

/** A return that has been resolved has no move left. */
export const isOpen = (claim: Pick<Item, "resolvedAt">): boolean => !claim.resolvedAt;

export const itemName = (item: Pick<ClaimItem, "title" | "reference">): string =>
  item.reference ? `${item.title} (${item.reference})` : item.title;

export function outcomeChip(item: ClaimItem, { words }: Reading): Chip {
  return item.outcome === "ACCEPTED"
    ? { label: words("accepted", { count: item.acceptedQty }), tone: "success" }
    : item.outcome === "REJECTED"
      ? { label: words("rejected"), tone: "danger" }
      : { label: words("pending"), tone: "warning" };
}
