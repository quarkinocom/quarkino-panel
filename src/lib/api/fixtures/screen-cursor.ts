/** What every fixture of a list read by position answers with. */
import type { FixtureRequest } from "./screen-answers.ts";
import { ok } from "./screen-answers.ts";

/**
 * One page of these rows, the way a cursor endpoint answers: the cursor is the
 * position the page ends at, opaque to whoever sends it back.
 */
export function cursored<Row extends object>(rows: readonly Row[], { query }: FixtureRequest) {
  const limit = Math.min(100, Math.max(1, Number(query.limit ?? 20)));
  const start = query.cursor ? Number(query.cursor.replace(/^pos_/, "")) : 0;
  const end = start + limit;
  return ok({
    items: rows.slice(start, end),
    limit,
    nextCursor: end < rows.length ? `pos_${end}` : null,
  });
}
