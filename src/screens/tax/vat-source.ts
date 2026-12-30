import type { FieldBindings, Reading } from "@/lib/pages/binding";

/** What the check of a number asks for. */
export const VALIDATED: FieldBindings = { vat: { name: "vatId", rules: { maxLength: 32 } } };

/** Who says a number is right: its form alone, the registry, or a person. */
const SOURCES: readonly string[] = ["format", "vies", "manual"];

export const sourceName = (source: string | null | undefined, { words }: Reading) =>
  source && SOURCES.includes(source) ? words(`source-${source}`) : source;
