import { MissingValue } from "@/components/ui/missing-value";
import { type CatalogRenderer } from "../cell-kit";

/**
 * One state, and that is the whole component.
 *
 * The dash is the drawing and the reason is the content; there is no second
 * arrangement of those two. What the cell cannot show is the half that matters
 * — the word is only in the accessibility tree — so the entry's `props` carries
 * it rather than a variant axis pretending to.
 */
export const missingValueCell: CatalogRenderer = ({ t }) => (
  <MissingValue reason={t("missing-reason")} />
);
