import type { Body } from "@/lib/api/shapes";

import { knownLanguage } from "./translation";

export type ImportRow = Body<"importGlossaryTerms">["rows"][number];

/** What the request takes. */
export const MAX_ROWS = 500;
const MAX_TERM = 200;
const MAX_TARGET = 500;

/** A spreadsheet writes `;` where the comma is a decimal point. */
const separatorOf = (header: string) =>
  [",", ";", "\t"].reduce((best, one) =>
    header.split(one).length > header.split(best).length ? one : best,
  );

/** The rows of a CSV, quoted cells and all, each with the line it is on. */
export function readCsv(text: string): { line: number; cells: string[] }[] {
  const source = text.replace(/^\uFEFF/, "");
  const separator = separatorOf(source.split(/\r?\n/, 1)[0] ?? "");
  const rows: { line: number; cells: string[] }[] = [];
  let cells: string[] = [];
  let cell = "";
  let quoted = false;
  let line = 1;
  let first = 1;
  const endRow = () => {
    cells.push(cell);
    if (cells.some((one) => one.trim() !== "")) rows.push({ line: first, cells });
    cells = [];
    cell = "";
  };
  for (let at = 0; at < source.length; at += 1) {
    const sign = source[at]!;
    if (sign === "\n") line += 1;
    if (quoted) {
      if (sign !== '"') cell += sign;
      else if (source[at + 1] === '"') {
        cell += '"';
        at += 1;
      } else quoted = false;
    } else if (sign === '"' && cell === "") quoted = true;
    else if (sign === separator) {
      cells.push(cell);
      cell = "";
    } else if (sign === "\n") {
      endRow();
      first = line;
    } else if (sign !== "\r") cell += sign;
  }
  endRow();
  return rows;
}

/** One thing wrong with a file: a key under the screen's words, and its values. */
export interface Problem {
  key: string;
  values?: Record<string, string | number>;
}

/**
 * A glossary as the request takes it, or everything that keeps it from being
 * one. The server refuses a bad row without saying which, so it is said here.
 */
export function readGlossary(text: string): { rows: ImportRow[]; problems: Problem[] } {
  const [header, ...lines] = readCsv(text);
  const names = (header?.cells ?? []).map((name) => name.trim());
  const termAt = names.findIndex((name) => name.toLowerCase() === "term");
  if (termAt < 0) return { rows: [], problems: [{ key: "file-no-term" }] };

  const problems: Problem[] = names.flatMap((name, index) =>
    index !== termAt && name !== "" && !knownLanguage(name, "en")
      ? [{ key: "file-row-column", values: { name } }]
      : [],
  );
  if (lines.length === 0) problems.push({ key: "file-no-rows" });
  if (lines.length > MAX_ROWS) {
    problems.push({ key: "file-too-many", values: { count: lines.length, max: MAX_ROWS } });
  }

  const rows = lines.map(({ line, cells }): ImportRow => {
    const term = (cells[termAt] ?? "").trim();
    const targets = Object.fromEntries(
      names.flatMap((name, index) => {
        const target = (cells[index] ?? "").trim();
        return index !== termAt && name && target ? [[name, target]] : [];
      }),
    );
    if (!term) problems.push({ key: "file-row-empty", values: { row: line } });
    if (term.length > MAX_TERM || Object.values(targets).some((one) => one.length > MAX_TARGET)) {
      problems.push({ key: "file-row-long", values: { row: line } });
    }
    return Object.keys(targets).length > 0 ? { term, targets } : { term };
  });
  return { rows, problems };
}
