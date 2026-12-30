"use client";
import { RecordHistory } from "../audit/RecordHistory";

/** Who changed the plan, and what. */
export const PlanHistory = ({ record: { id } }: { record: { id: string } }) => (
  <RecordHistory targetType="membership_plan" targetId={id} />
);
