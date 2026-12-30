import type { Row } from "@/lib/api/shapes";
import type { Reading } from "@/lib/pages/binding";

export type Hold = Row<"listReservations", "holds">;

/** What the piece is called: its title, or the reference where it has none. */
export const pieceOf = ({ title, reference, productEntryId }: Hold) =>
  title || reference || productEntryId;

/** Who holds it: by name, else how they are reached, else the kind of holder. */
export const holderOf = ({ holder }: Pick<Hold, "holder">, { words }: Reading) =>
  holder.name || holder.email || holder.phone || words(holder.kind);

/** How the holder is reached, where that is not already what they are called. */
export const contactOf = ({ holder }: Pick<Hold, "holder">) =>
  holder.name ? (holder.email ?? holder.phone) : null;

/** A placed order's hold has no end of its own: it is over when the order is. */
export const endsWithOrder = ({ holder }: Pick<Hold, "holder">) => holder.kind === "order";

/** The order or the draft it is on, in the orders' own pages. */
export const orderOf = ({ holder }: Pick<Hold, "holder">) =>
  holder.orderId && (holder.kind === "order" || holder.kind === "draft")
    ? `/commerce/orders/${holder.kind === "draft" ? "drafts/" : ""}${encodeURIComponent(holder.orderId)}`
    : null;

/** Only a hold that is still on can be extended, released or moved. */
export const running = ({ status }: Pick<Hold, "status">) =>
  status === "active" || status === "expiring";

/** Only a hold with an end of its own can be given a later one. */
export const extendable = (hold: Pick<Hold, "status" | "holder">) =>
  running(hold) && !endsWithOrder(hold);

const MOVABLE = new Set(["customer", "guest", "orphaned"]);

/** A hold no draft and no order has, still on. */
export const movable = (hold: Pick<Hold, "status" | "holder">) =>
  running(hold) && MOVABLE.has(hold.holder.kind);
