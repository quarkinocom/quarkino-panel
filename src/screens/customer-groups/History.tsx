"use client";
import { usePage } from "@/lib/pages/PageProvider";

import { RecordHistory } from "../audit/RecordHistory";
import type { Group } from "./groups";

export const GroupHistory = ({ record: { id } }: { record: Group }) => (
  <RecordHistory targetType="customer_group" targetId={id} />
);

/** Beside the form, which is about the list the address names. */
export function PriceListHistory() {
  const { params } = usePage();
  return <RecordHistory targetType="price_list" targetId={params.id!} />;
}
