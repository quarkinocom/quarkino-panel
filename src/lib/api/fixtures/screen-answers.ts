/** What every screen's fixtures are written with. */
import type { FileAnswer } from "../file-answer.ts";
import type { Operation } from "../operations.ts";
import type { RawResponse } from "../transport.ts";

export interface FixtureRequest {
  params: Readonly<Record<string, string>>;
  query: Readonly<Record<string, string>>;
  body: Readonly<Record<string, unknown>>;
  locale: string;
}

/** One operation, and what it answers. */
export type FixtureAnswer = [
  operation: Operation,
  answer: (request: FixtureRequest) => RawResponse,
];

export const ok = (body: unknown, status = 200): RawResponse => ({ ok: true, status, body });

/** A file, as the transport hands one over. */
export const file = (name: string, text: string, type = "text/csv"): RawResponse =>
  ok({ blob: new Blob([text], { type }), name } satisfies FileAnswer);

/** A refusal in the backend's own envelope. */
export const refuse = (
  status: number,
  code: string,
  key: string,
  message: string,
  details?: Readonly<Record<string, unknown>>,
): RawResponse => ({
  ok: false,
  status,
  body: { error: { code, key, message, ...(details && { details }) } },
});

/** One page of these rows, in the envelope a list answers in. */
export function paged<Row extends object>(
  itemsKey: string,
  rows: readonly Row[],
  { query }: FixtureRequest,
): RawResponse {
  const [, descending, field] = /^(-?)(.*)$/.exec(query.sort ?? "")!;
  const wanted = query.q?.toLowerCase();
  const text = (row: Row, key: string) => String((row as Record<string, unknown>)[key] ?? "");
  const found = rows
    .filter((row) => !wanted || JSON.stringify(row).toLowerCase().includes(wanted))
    .toSorted((a, b) =>
      field
        ? text(a, field).localeCompare(text(b, field), "en", { numeric: true }) *
          (descending ? -1 : 1)
        : 0,
    );
  const page = Math.max(1, Number(query.page ?? 1));
  const pageSize = Number(query.pageSize ?? 20);
  return ok({
    [itemsKey]: found.slice((page - 1) * pageSize, page * pageSize),
    total: found.length,
    page,
    pageSize,
  });
}
