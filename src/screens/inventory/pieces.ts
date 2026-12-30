import type { Chip, Reading } from "@/lib/pages/binding";

import type { Piece } from "./stock";

const PIECE_TONE: Record<Piece["state"], Chip["tone"]> = {
  AVAILABLE: "success",
  RESERVED: "info",
  SOLD: "neutral",
  WITHDRAWN: "warning",
};

/** Where one piece stands: on the shelf, held for someone, sold, or taken out. */
export const pieceState = ({ state: one }: Piece, { words }: Reading): Chip => ({
  label: words(`piece-${one}`),
  tone: PIECE_TONE[one],
});
