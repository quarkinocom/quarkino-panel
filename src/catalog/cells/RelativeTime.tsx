import { RelativeTime } from "@/components/ui/relative-time";
import { is, type CatalogRenderer } from "../cell-kit";

/**
 * A fixed instant **and** a fixed reading of it.
 *
 * Both halves are needed and the second is the one that is easy to miss. A
 * fixture with a fixed date and a component that reads the wall clock renders
 * "5 days ago" today and "6 days ago" tomorrow, so the committed screenshot
 * drifts on its own — a gate that fails on a day nobody changed anything, or,
 * worse, one whose tolerance quietly absorbs a real change. `now` is what makes
 * this cell say the same thing in a year, and it is on the component rather
 * than only here because a server-rendered page needs the same escape.
 */
const RECORDED_AT = Date.UTC(2026, 7, 28, 9, 12);
const READ_AT = Date.UTC(2026, 7, 31, 9, 12);

export const relativeTimeCell: CatalogRenderer = ({ state, t }) =>
  is(state, "empty") ? (
    <RelativeTime value={null} absent={t("missing-reason")} now={READ_AT} />
  ) : (
    <RelativeTime value={RECORDED_AT} now={READ_AT} />
  );
