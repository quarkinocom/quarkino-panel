import type { Row } from "@/lib/api/shapes";
import type { Reading } from "@/lib/pages/binding";

export type Person = Row<"listPeople", "people">;
export type Relation = Person["relations"][number];

/** What the orders say of a person, for whoever may read orders; the list has the count alone. */
export interface OrderSummary {
  count: number;
  lastPaidAt?: string | null;
  spend?: readonly { currency: string; totalMinor: number }[];
}

/** The answer leaves its summaries open: each module's own, under the module's key. */
export const ordersOf = ({ summaries }: Person): OrderSummary | null => {
  const own = summaries["commerce.orders"] as Partial<OrderSummary> | undefined;
  return typeof own?.count === "number" ? { ...own, count: own.count } : null;
};

/** By name, else by what is held here to reach them. The panel makes up no reference. */
export const personName = (
  { firstName, lastName, email, phone }: Person,
  { words }: Reading,
): string =>
  [firstName, lastName].filter(Boolean).join(" ").trim() || email || phone || words("unnamed");

/** The relations the panel has words for. Another module's is shown by its key. */
const RELATIONS = new Set([
  "commerce.orders",
  "commerce.reservations",
  "commerce.waitlist",
  "engagement.submissions",
  "engagement.cases",
  "engagement.posts",
  "helpdesk.messages",
  "kernel.members",
  "kernel.introductions",
]);
export const relationName = ({ key }: Relation, { words }: Reading): string =>
  RELATIONS.has(key) ? words(`relation.${key}`) : key;
