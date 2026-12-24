import type { Row } from "@/lib/api/shapes";
import type { Reading } from "@/lib/pages/binding";

export type Hold = Row<"listReservations", "holds">;

/** What the piece is called: its title, or the reference where it has none. */
export const pieceOf = ({ title, reference, productEntryId }: Hold) =>
  title || reference || productEntryId;

/** Who holds it: an email where the server has one, else the kind of holder. */
export const holderOf = ({ holder }: Pick<Hold, "holder">, { words }: Reading) =>
  holder.email ?? words(holder.kind);

/** Only a hold that is still on can be extended, released or moved. */
export const running = ({ status }: Pick<Hold, "status">) =>
  status === "active" || status === "expiring";

/** A hold a cart has, still on: one a draft has already is on its draft. */
export const movable = (hold: Pick<Hold, "status" | "holder">) =>
  running(hold) && hold.holder.kind !== "draft";
