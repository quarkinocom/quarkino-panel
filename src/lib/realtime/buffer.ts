/**
 * A capped buffer that drops from the head.
 *
 * `window-manager` and `performance-budget` say the same thing from two
 * directions: retained content is capped per window, and an unbounded log view
 * will eat the tab. Four log streams at a few hundred lines a second is not an
 * unusual afternoon for the operator this is built for.
 *
 * Dropping from the **head** rather than refusing new lines, because the end
 * of a log is the part somebody is watching. A buffer that filled up and then
 * stopped would look exactly like a stream that died.
 */
import { normaliseForSearch } from "../search/normalise.ts";

export interface BufferedLine {
  /** Monotonic, so a virtualiser and a key have something stable. */
  seq: number;
  text: string;
}

export class LineBuffer {
  private lines: BufferedLine[] = [];
  private nextSeq = 0;
  /** How many lines were dropped, so a viewer can say so rather than lying. */
  private dropped = 0;

  // Not a parameter property: type stripping cannot emit one, and the tests
  // import this module directly.
  private readonly capacity: number;

  constructor(capacity: number) {
    this.capacity = capacity;
  }

  push(texts: readonly string[]): void {
    for (const text of texts) {
      this.lines.push({ seq: this.nextSeq, text });
      this.nextSeq += 1;
    }
    const excess = this.lines.length - this.capacity;
    if (excess > 0) {
      this.lines.splice(0, excess);
      this.dropped += excess;
    }
  }

  /** The retained lines. Never a copy per render — a viewer slices what it shows. */
  all(): readonly BufferedLine[] {
    return this.lines;
  }

  droppedCount(): number {
    return this.dropped;
  }

  clear(): void {
    this.lines = [];
    this.dropped = 0;
    // `nextSeq` deliberately keeps counting: a cleared view is not a new
    // stream, and reusing sequence numbers would make two different lines
    // share a React key.
  }
}

/**
 * Each line's comparable form, made once.
 *
 * A buffered line never changes, so there is no reason to fold it again on
 * every keystroke — and while a query is set, the filter re-runs for every
 * batch the stream delivers, not only when the query changes.
 */
const comparable = new WeakMap<BufferedLine, string>();

function comparableText(line: BufferedLine): string {
  let text = comparable.get(line);
  if (text === undefined) {
    text = normaliseForSearch(line.text);
    comparable.set(line, text);
  }
  return text;
}

/**
 * Lines matching a query, with their own positions kept.
 *
 * A plain substring rather than a regular expression: this runs over the whole
 * buffer on every keystroke, and a user-supplied pattern is both slower and a
 * way to hang the tab on a pathological one.
 *
 * Compared through `normaliseForSearch`, like every other search box in the
 * panel. It was `toLowerCase()` until recently, which found that this was the one
 * search a Persian keyboard's digits could not reach: `۵۰۳` never found the
 * `503` in a log line.
 */
export function searchLines(
  lines: readonly BufferedLine[],
  query: string,
): readonly BufferedLine[] {
  const needle = normaliseForSearch(query);
  if (!needle) return lines;
  return lines.filter((line) => comparableText(line).includes(needle));
}
