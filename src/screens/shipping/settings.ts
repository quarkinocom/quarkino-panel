import type { CarrierField } from "./lists";

/** The registry's name for a carrier's settings. */
export const SETTINGS = "SHIPPING_SETTINGS";

/**
 * One setting of a carrier: its name and its value, which keeps its own type. A
 * number stays a number and a yes stays a yes, where pairs of words would send
 * every one of them back as text. A value that is itself a list or a group of
 * values is shown, not edited, and sent back as it came.
 */
export interface Setting {
  key: string;
  value: unknown;
}

export const asSettings = (value: unknown): Setting[] =>
  Array.isArray(value)
    ? value.filter(
        (one): one is Setting =>
          Boolean(one) && typeof one === "object" && typeof (one as Setting).key === "string",
      )
    : [];

/** A carrier's settings as rows, in the order the server keeps them. */
export const settingRows = (settings: Record<string, unknown> | undefined | null): Setting[] =>
  Object.entries(settings ?? {}).map(([key, value]) => ({ key, value }));

/** The rows as the server keeps them. A row with no name is left out. */
export const settingsOf = (rows: unknown): Record<string, unknown> =>
  Object.fromEntries(
    asSettings(rows)
      .filter(({ key }) => key.trim())
      .map(({ key, value }) => [key.trim(), value]),
  );

/** `duplicate-keys` for a name used twice, `rows-invalid` for a number left empty. */
export function validateSettings(value: unknown) {
  const named = asSettings(value).filter(({ key }) => key.trim());
  const names = named.map(({ key }) => key.trim());
  if (new Set(names).size !== names.length) return { key: "duplicate-keys" };
  return named.some(({ value: one }) => one === null) ? { key: "rows-invalid" } : null;
}

/** The rows a declaration keeps: the ones it names, and the ones the carrier already held. */
export function keptRows(
  rows: readonly Setting[],
  declared: readonly CarrierField[],
  held: readonly string[],
): Setting[] {
  const keep = new Set([...declared.flatMap(({ name }) => (name ? [name] : [])), ...held]);
  return rows.filter(({ key }) => keep.has(key.trim()));
}
