/** Letters and digits nobody reads for one another: no O and 0, no I, L and 1. */
const LETTERS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const LENGTH = 6;
/** As many as one request may make. */
export const MOST_CODES = 200;

/** So many codes, each once. They are money, so they are not guessable. */
export function makeCodes(prefix: string, count: number): string[] {
  const made = new Set<string>();
  while (made.size < Math.min(count, MOST_CODES)) {
    const random = crypto.getRandomValues(new Uint32Array(LENGTH));
    made.add(prefix + [...random].map((one) => LETTERS[one % LETTERS.length]).join(""));
  }
  return [...made];
}

/** The codes as typed, one a line. */
export const codesIn = (text: string): string[] =>
  text
    .split("\n")
    .map((line) => line.trim().toUpperCase())
    .filter(Boolean);

/** The first code written twice, and where. */
export function writtenTwice(codes: readonly string[]) {
  for (const [at, code] of codes.entries()) {
    const first = codes.indexOf(code);
    if (first !== at) return { code, first: first + 1, second: at + 1 };
  }
  return null;
}
