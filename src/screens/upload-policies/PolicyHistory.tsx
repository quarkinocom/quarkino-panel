"use client";
import { RecordHistory } from "../audit/RecordHistory";
import type { PolicyDetail } from "./policies";

/** Who made or changed the policy, from the audit log. */
export const PolicyHistory = ({ record: { id } }: { record: PolicyDetail }) => (
  <RecordHistory targetType="upload_policy" targetId={id!} />
);
