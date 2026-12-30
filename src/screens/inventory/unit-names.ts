import { listStock } from "@/lib/api/generated/quarkino-operations";
import type { AppError } from "@/lib/api/app-error";
import type { Answer } from "@/lib/api/shapes";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import { unitName, type Listed } from "./stock";

/** The most ids the list takes at once. */
const MOST = 100;

/** The units a refusal names by their ids, as a person knows them. An id nothing answers stays one. */
export function useUnitNames(ids: readonly string[]): (id: string) => string {
  const { offered, reading } = usePage();
  const asked = [...new Set(ids)].toSorted().slice(0, MOST);
  const { record } = useRecord<readonly Listed[]>(
    asked.length > 0 && offered(listStock)
      ? {
          operation: listStock,
          query: () => ({
            ids: asked.join(","),
            includeRetired: "true",
            pageSize: String(MOST),
          }),
          pick: (answer: Answer<"listStock">) => answer.units,
        }
      : undefined,
  );
  return (id) => {
    const unit = record?.find((one) => one.id === id);
    return unit ? unitName(unit, reading) : reading.words("unit-unknown", { id });
  };
}

/** One member of a refusal's `details`, as the list it should be. */
export const listedIn = <T>(error: AppError | null | undefined, member: string): T[] => {
  const value = error?.details?.[member];
  return Array.isArray(value) ? (value as T[]) : [];
};
