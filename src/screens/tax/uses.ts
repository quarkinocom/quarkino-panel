import type { AppError } from "@/lib/api/app-error";
import {
  listContentTypes,
  listEntries,
  listShippingMethods,
  listTaxRates,
} from "@/lib/api/generated/quarkino-operations";
import type { Operation } from "@/lib/api/operations";

/** What can name a tax class, in the order it is said, and the page that has it. */
const PAGES: readonly (readonly [use: string, operation: Operation, href: string])[] = [
  ["rates", listTaxRates, "/commerce/tax"],
  ["shippingMethods", listShippingMethods, "/commerce/shipping"],
  ["products", listEntries, "/content/entries"],
  ["trashedProducts", listEntries, "/content/entries/trash"],
  ["contentTypes", listContentTypes, "/content/types"],
];

/** What still names a class, with how many of each the server counted. */
export function usesOf({ details }: AppError) {
  const uses = (details?.uses ?? {}) as Record<string, unknown>;
  return PAGES.flatMap(([use, operation, href]) => {
    const count = uses[use];
    return typeof count === "number" && count > 0 ? [{ use, count, operation, href }] : [];
  });
}
