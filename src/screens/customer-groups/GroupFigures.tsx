"use client";
import { listMembershipPlans, listPriceLists } from "@/lib/api/generated/quarkino-operations";
import type { Row } from "@/lib/api/shapes";
import type { ChoiceSource } from "@/lib/pages/binding";
import { useChoices } from "@/lib/pages/choices";
import { FigureCards, useTotal } from "@/lib/pages/FigureCards";
import { usePage } from "@/lib/pages/PageProvider";

import type { Group } from "./groups";

/** Of all the plans, the ones that put their holders in this group: no filter asks for them. */
const givesGroup = (id: string): ChoiceSource => ({
  operation: listMembershipPlans,
  choice: (plan: Row<"listMembershipPlans", "plans">) =>
    plan.customerGroupId === id ? { value: plan.id, label: plan.name } : null,
});

/** Only who runs the instance is told how many are in a group; to anybody else it is not a zero. */
export function GroupFigures({ record: { id, memberCount } }: { record: Group }) {
  const { offered } = usePage();
  const lists = useTotal(listPriceLists, { groupId: id });
  const readable = offered(listMembershipPlans);
  const { byId, failed, pending } = useChoices([{ id: "plans", choices: givesGroup(id) }]);
  const plans = !readable || failed ? null : pending ? undefined : (byId.plans?.length ?? 0);
  return (
    <FigureCards
      figures={{
        "figure-members": memberCount ?? null,
        "figure-lists": lists,
        "figure-plans": plans,
      }}
    />
  );
}
