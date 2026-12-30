"use client";
import { Note } from "@/lib/pages/PageDialogs";
import { usePage } from "@/lib/pages/PageProvider";

import { itemName, type Claim } from "./claims";

/** Why an item, or the rest of one, was not taken back. */
export function DecisionNotes({ record: { items } }: { record: Claim }) {
  const { words } = usePage().reading;
  const told = items.filter(
    ({ outcome, rejectedReason }) => outcome !== "PENDING" && rejectedReason,
  );
  return (
    <div className="flex flex-col gap-3 empty:hidden">
      {told.map((item) => (
        <Note key={item.id} tone="info">
          {item.outcome === "ACCEPTED"
            ? words("rest", {
                item: itemName(item),
                count: item.acceptedQty,
                total: item.requestedQty,
                reason: item.rejectedReason!,
              })
            : words("refused-why", { item: itemName(item), reason: item.rejectedReason! })}
        </Note>
      ))}
    </div>
  );
}
