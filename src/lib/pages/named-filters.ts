import type { Chip } from "./binding";

/** Something a server declares by key, with what it and its choices are called. */
export interface Named {
  key: string;
  label: string;
  options?: readonly { value: string; label: string }[];
}

const textOf = (value: unknown) =>
  typeof value === "object" && value !== null ? JSON.stringify(value) : String(value);

/**
 * Filters as somebody reads them: each by its own name, and a chosen value by
 * its own. What nobody named, or a list this operator may not read, keeps its key.
 */
export const namedFilters = (
  filters: Readonly<Record<string, unknown>> | null | undefined,
  declared: readonly Named[],
): Chip[] =>
  Object.entries(filters ?? {}).flatMap(([key, value]) => {
    const filter = declared.find((one) => one.key === key);
    return (Array.isArray(value) ? value : [value]).map((one): Chip => {
      const text = textOf(one);
      const said = filter?.options?.find((option) => option.value === text)?.label ?? text;
      return { label: `${filter?.label ?? key}: ${said}`, tone: "neutral" };
    });
  });

/** Columns by the names the server gives them, in the order they were asked for. */
export const namedColumns = (
  keys: readonly string[] | null | undefined,
  declared: readonly { key?: string; label?: string }[],
): Chip[] =>
  (keys ?? []).map((key) => ({
    label: declared.find((one) => one.key === key)?.label ?? key,
    tone: "neutral",
  }));
