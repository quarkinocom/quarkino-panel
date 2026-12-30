"use client";
import { RecordHistory } from "../audit/RecordHistory";
import type { Subscription } from "./webhooks";

/** Who made, changed, tested or rotated it, from the audit log. */
export const SubscriptionHistory = ({ record: { id } }: { record: Subscription }) => (
  <RecordHistory targetType="webhook_subscription" targetId={id} />
);
