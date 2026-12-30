import { getCustomerGroup } from "@/lib/api/generated/quarkino-operations";
import type { Answer, Row } from "@/lib/api/shapes";
import { formatDate } from "@/lib/format";
import type { Reading, RecordSource } from "@/lib/pages/binding";

export type Group = Row<"listCustomerGroups", "groups">;
export type PriceList = Row<"listPriceLists", "priceLists">;
export type Membership = Answer<"listCustomerMemberships">["subscriptions"][number];

/** One group, read by its id: a link opens it wherever it sits in the list. */
export const thisGroup: RecordSource<Group> = {
  operation: getCustomerGroup,
  pick: (answer: Answer<"getCustomerGroup">) => answer.group,
};

/** From when to when a list is asked, with an open end said as one. */
export function validity({ validFrom, validTo }: PriceList, { locale, words }: Reading): string {
  const from = validFrom ? formatDate(validFrom, { locale }) : "";
  const to = validTo ? formatDate(validTo, { locale }) : "";
  if (from && to) return words("valid-both", { from, to });
  if (from) return words("valid-from", { from });
  return to ? words("valid-to", { to }) : words("valid-always");
}
