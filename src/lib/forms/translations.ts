/**
 * A value per language, as a form holds it.
 *
 * A server's `localisable` field arrives as an object keyed by locale code.
 * The control edits exactly the locales it is given and keeps the rest, so a
 * record translated into a language this panel does not offer is not
 * stripped by being saved from here.
 */
export type TranslationValues = Record<string, string>;

/** An object of strings, whatever else the server put in it. */
export function toTranslations(raw: unknown): TranslationValues {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const out: TranslationValues = {};
  for (const [code, text] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof text === "string") out[code] = text;
  }
  return out;
}

/** The locale codes with nothing written, in the order given. Whitespace is nothing. */
export function missingTranslations(value: TranslationValues, codes: readonly string[]): string[] {
  return codes.filter((code) => (value[code] ?? "").trim() === "");
}
