"use client";
import { usePage } from "@/lib/pages/PageProvider";

import { RecordHistory } from "../audit/RecordHistory";

/** Beside the form, which is about the campaign the address names. */
export function CampaignHistory() {
  const { params } = usePage();
  return <RecordHistory targetType="campaign" targetId={params.id!} />;
}
