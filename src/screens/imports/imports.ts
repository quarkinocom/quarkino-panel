import { knownWords } from "@/lib/pages/known-words";
import type { Answer, Row } from "@/lib/api/shapes";

export type Importer = Row<"listImporters", "importers">;
/**
 * What came of the file. Neither is asked to run in the background here, so an
 * answer that says it is still running is not one of these.
 */
export type Preview = Extract<Answer<"previewImportJob">, { summary?: unknown }>;
export type Applied = Extract<Answer<"applyImportJob">, { counts?: unknown }>;
export type Touched = Row<"listImportJobRecords", "records">;
export type Mode = "all_or_nothing" | "best_effort";

/** What a preview says a file would do, in the four counts it keeps. */
export const countsOf = (preview: Preview | null | undefined) => ({
  create: preview?.summary?.counts?.create ?? 0,
  update: preview?.summary?.counts?.update ?? 0,
  skip: preview?.summary?.counts?.skip ?? 0,
  error: preview?.summary?.counts?.error ?? 0,
});

/** What is handed to the apply dialog, and what it hands back. */
export interface ApplyRequest {
  jobId: string;
  previewToken: string;
  mode: Mode;
  counts: ReturnType<typeof countsOf>;
  done: (answer: Applied) => void;
}

/** The importers the panel names in both languages. */
export const importerWords = knownWords("importer", [
  "content.entries",
  "seo.redirects",
  "catalog.prices",
  "people.customers",
  "inventory.stock_movements",
  "catalog.units",
]);
