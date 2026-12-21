/**
 * Pairs of text, as a form holds them and as a server stores them.
 *
 * A server's map is an object; the control edits an ordered list, because two
 * rows with the same key must be able to exist for the moment between typing
 * the first and fixing it. These are the conversions, and the one question a
 * submit has to ask.
 */
export interface KeyValuePair {
  key: string;
  value: string;
}

/** An object, or a list of `{ key, value }`, as a list of pairs. Anything else is none. */
export function toPairs(raw: unknown): KeyValuePair[] {
  if (Array.isArray(raw)) {
    return raw.flatMap((entry): KeyValuePair[] => {
      if (!entry || typeof entry !== "object") return [];
      const record = entry as Record<string, unknown>;
      return typeof record.key === "string"
        ? [{ key: record.key, value: typeof record.value === "string" ? record.value : "" }]
        : [];
    });
  }
  if (raw && typeof raw === "object") {
    return Object.entries(raw as Record<string, unknown>).map(([key, value]) => ({
      key,
      value:
        typeof value === "string"
          ? value
          : value === null || value === undefined
            ? ""
            : String(value),
    }));
  }
  return [];
}

/** The pairs as a plain object, skipping rows with no key. The last of a repeated key wins. */
export function fromPairs(pairs: readonly KeyValuePair[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const { key, value } of pairs) {
    const name = key.trim();
    if (name) out[name] = value;
  }
  return out;
}

/** Whether two rows name the same key, ignoring surrounding space. */
export function hasDuplicateKeys(pairs: readonly KeyValuePair[]): boolean {
  const seen = new Set<string>();
  for (const { key } of pairs) {
    const name = key.trim();
    if (!name) continue;
    if (seen.has(name)) return true;
    seen.add(name);
  }
  return false;
}
