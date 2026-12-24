import type { Words } from "./binding";

/**
 * The panel's word for a record the server ships with a name in one language.
 *
 * A server that seeds records (reasons, classes, states) sends their names in
 * its own language, and the panel says the ones it knows in the operator's.
 * But a seeded record can be renamed, and the panel's word would then hide the
 * operator's name. So the word is used only while the name is still the one
 * the server shipped: `shipped` maps each known key to that name. A record the
 * panel does not know, or one renamed, is called what the server calls it.
 *
 * `group` is where the words are, as `reason` for `reason.<key>`.
 */
export function shippedName(
  words: Words,
  group: string,
  shipped: Readonly<Record<string, string>>,
  key: string | null | undefined,
  name: string | null | undefined,
): string {
  if (key && Object.hasOwn(shipped, key) && (!name || shipped[key] === name))
    return words(`${group}.${key}`);
  return name || key || "";
}
