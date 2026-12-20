/**
 * What kind of change this is, and what to draw for it.
 *
 * The spec sends `oldValue` and `newValue` as `string | null` and nothing
 * else — never an object, never an array. So "readable for scalar values,
 * structured values and long text" is not three shapes arriving; it is one
 * shape and **an inference this file makes**, which is why the inference is
 * named in the result rather than acted on silently. A string that merely
 * looks like JSON rendered as a tree, with no indication that the panel
 * guessed, is worse than the string.
 *
 * Pure. A diff is exactly the kind of thing that looks right in a screenshot
 * and is wrong on the third input.
 */

/** Above this a value is prose rather than a field, and is diffed by word. */
export const LONG_TEXT_CHARS = 120;

export type DiffKind = "scalar" | "structured" | "text" | "unrecorded";

export interface DiffSegment {
  /** `same` on both sides, `removed` from the before, `added` to the after. */
  type: "same" | "removed" | "added";
  value: string;
}

export interface StructuredRow {
  key: string;
  before: string | null;
  after: string | null;
  changed: boolean;
}

export type DiffResult =
  | { kind: "unrecorded" }
  | { kind: "scalar"; before: string | null; after: string | null }
  | { kind: "text"; segments: DiffSegment[] }
  | { kind: "structured"; rows: StructuredRow[] };

/** JSON, or a string that happens to start with a bracket and is not. */
function parseStructured(value: string | null): Record<string, unknown> | unknown[] | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed.startsWith("{") && !trimmed.startsWith("[")) return null;
  try {
    const parsed: unknown = JSON.parse(trimmed);
    return parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/** A value as a person reads it. Never `[object Object]`, never `undefined`. */
function display(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return JSON.stringify(value);
}

/**
 * Word-level, not character-level.
 *
 * A character diff of a paragraph marks the letters inside words that merely
 * shifted, and the result is unreadable — which defeats the point of showing
 * the diff rather than the two values. Whitespace is kept with its word so
 * reassembling the segments reproduces the original exactly.
 */
export function diffWords(before: string, after: string): DiffSegment[] {
  const a = before.match(/\S+\s*/g) ?? [];
  const b = after.match(/\S+\s*/g) ?? [];

  // Longest common subsequence. The inputs are one field's worth of prose, and
  // the values are truncated server-side, so the quadratic table is bounded.
  const table: number[][] = Array.from({ length: a.length + 1 }, () =>
    new Array<number>(b.length + 1).fill(0),
  );
  // A read past the last row or column is the table's own boundary, which the
  // algorithm defines as zero — so `?? 0` is the definition, not a fallback.
  const lcs = (i: number, j: number) => table[i]?.[j] ?? 0;
  a.forEach((_, fromEnd) => {
    const i = a.length - 1 - fromEnd;
    const row = table[i];
    if (!row) return; // the table has a.length + 1 rows, so every i < a.length has one
    b.forEach((_, fromEndB) => {
      const j = b.length - 1 - fromEndB;
      row[j] = a[i] === b[j] ? lcs(i + 1, j + 1) + 1 : Math.max(lcs(i + 1, j), lcs(i, j + 1));
    });
  });

  const segments: DiffSegment[] = [];
  const push = (type: DiffSegment["type"], value: string) => {
    const last = segments[segments.length - 1];
    if (last && last.type === type) last.value += value;
    else segments.push({ type, value });
  };

  let i = 0;
  let j = 0;
  for (let x = a[i], y = b[j]; x !== undefined && y !== undefined; x = a[i], y = b[j]) {
    if (x === y) {
      push("same", x);
      i += 1;
      j += 1;
    } else if (lcs(i + 1, j) >= lcs(i, j + 1)) {
      push("removed", x);
      i += 1;
    } else {
      push("added", y);
      j += 1;
    }
  }
  for (const word of a.slice(i)) push("removed", word);
  for (const word of b.slice(j)) push("added", word);

  return segments;
}

/** Every key either side mentions, in first-seen order. */
function unionKeys(
  before: Record<string, unknown> | unknown[] | null,
  after: Record<string, unknown> | unknown[] | null,
): string[] {
  const keys: string[] = [];
  for (const source of [before, after]) {
    if (!source) continue;
    for (const key of Object.keys(source)) if (!keys.includes(key)) keys.push(key);
  }
  return keys;
}

/**
 * One field change, classified and prepared.
 *
 * The order of the tests is the whole design:
 *
 * 1. **Unrecorded first.** A change whose values were not kept is not a diff
 *    of two empty strings; it is a different fact and says so.
 * 2. **Structured**, if either side parses as an object or an array. Then the
 *    comparison is per key, so a reader sees which key moved rather than two
 *    walls of JSON.
 * 3. **Text**, if either side is long enough to be prose.
 * 4. **Scalar** otherwise — two values side by side, which is what a field is.
 */
export function diffChange(change: {
  before: string | null;
  after: string | null;
  recorded: boolean;
}): DiffResult {
  if (!change.recorded) return { kind: "unrecorded" };

  const beforeStructured = parseStructured(change.before);
  const afterStructured = parseStructured(change.after);
  if (beforeStructured || afterStructured) {
    const rows = unionKeys(beforeStructured, afterStructured).map((key) => {
      const before = display((beforeStructured as Record<string, unknown>)?.[key]);
      const after = display((afterStructured as Record<string, unknown>)?.[key]);
      return { key, before, after, changed: before !== after };
    });
    return { kind: "structured", rows };
  }

  const before = change.before ?? "";
  const after = change.after ?? "";
  if (before.length > LONG_TEXT_CHARS || after.length > LONG_TEXT_CHARS) {
    return { kind: "text", segments: diffWords(before, after) };
  }

  return { kind: "scalar", before: change.before, after: change.after };
}
