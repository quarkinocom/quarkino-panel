import { getCouponRulebook, listCouponRulebooks } from "@/lib/api/generated/quarkino-operations";
import type { Answer, Row } from "@/lib/api/shapes";
import type { ChoiceSource, RecordSource } from "@/lib/pages/binding";

type Rulebook = Answer<"getCouponRulebook">["rulebook"];

/** The promotion behind one code. */
export const promotionOf = (id: string | undefined): RecordSource<Rulebook> => ({
  operation: getCouponRulebook,
  params: () => ({ id: id ?? "" }),
  pick: ({ rulebook }: Answer<"getCouponRulebook">) => rulebook,
});

/** Promotions by name: those the rows carry, and never all of them. */
export const promotionNames: ChoiceSource = {
  operation: listCouponRulebooks,
  byIds: "ids",
  choice: ({ id, name }: Row<"listCouponRulebooks", "rulebooks">) => ({ value: id, label: name }),
};
