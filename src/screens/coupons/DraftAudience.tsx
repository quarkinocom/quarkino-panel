"use client";
import { useChoices } from "@/lib/pages/choices";
import { usePage } from "@/lib/pages/PageProvider";

import { viewNames, type Rulebook } from "./promotions";

/** The draft's audience, by the name of the saved view it names. */
export function DraftAudience({ record }: { record: Rulebook }) {
  const { reading } = usePage();
  const { byId } = useChoices([{ id: "audience", choices: viewNames }]);
  const id = record.audienceViewId;
  const name = id ? byId.audience?.find((one) => one.value === id)?.label : undefined;
  return (
    <dl className="text-theme-sm flex items-baseline justify-between gap-3">
      <dt className="text-foreground-muted">{reading.words("rb-saved-view")}</dt>
      <dd className="text-foreground" dir="auto">
        {id ? (name ?? reading.words("rb-audience-unread")) : reading.words("rb-no-audience")}
      </dd>
    </dl>
  );
}
