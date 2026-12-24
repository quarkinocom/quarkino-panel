/**
 * Words for things a server names by key and describes in one language only.
 *
 * A registry the panel knows is named in the operator's language, by its key;
 * anything else keeps the server's own text, so a module added after the panel
 * was built still reads as something rather than as a key.
 */
type Words = (key: string) => string;

export interface KnownWords {
  label: (
    key: string | null | undefined,
    fallback: string | null | undefined,
    words: Words,
  ) => string;
  description: (
    key: string | null | undefined,
    fallback: string | null | undefined,
    words: Words,
  ) => string | undefined;
}

export function knownWords(prefix: string, keys: readonly string[]): KnownWords {
  const known = new Set(keys);
  const has = (key: string | null | undefined): key is string => !!key && known.has(key);
  return {
    label: (key, fallback, words) =>
      has(key) ? words(`${prefix}.${key}.label`) : (fallback ?? key ?? ""),
    description: (key, fallback, words) =>
      has(key) ? words(`${prefix}.${key}.description`) : (fallback ?? undefined),
  };
}
