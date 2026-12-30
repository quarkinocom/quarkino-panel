"use client";
import { listMemberships } from "@/lib/api/generated/quarkino-operations";
import { FigureCards, useTotal } from "@/lib/pages/FigureCards";
import { Note } from "@/lib/pages/PageDialogs";
import { usePage } from "@/lib/pages/PageProvider";

import { endOfDays } from "./memberships";

const active = (planId: string) => ({ planId, status: "ACTIVE" });

export function HolderFigures({ record: { id } }: { record: { id: string } }) {
  const holders = useTotal(listMemberships, active(id));
  const ending = useTotal(listMemberships, { ...active(id), expiringBefore: endOfDays(7) });
  return <FigureCards figures={{ "holders-active": holders, "holders-ending": ending }} />;
}

/** Beside the form that changes a plan: whom the change reaches, and when. */
export function HoldersNote({ record }: { record: { id: string } | undefined }) {
  const { params, reading } = usePage();
  const count = useTotal(listMemberships, active(record?.id ?? params.id ?? ""));
  return (
    <Note tone="warning">
      {typeof count === "number" && (
        <strong className="mb-1 block">{reading.words("holders-count", { count })}</strong>
      )}
      {reading.words("holders-body")}
    </Note>
  );
}
