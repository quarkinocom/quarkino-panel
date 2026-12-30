"use client";
import { RecordHistory } from "../audit/RecordHistory";
import type { Division } from "./places";

/** Who made, moved or renamed the place, from the audit log. */
export const PlaceHistory = ({ record: { id } }: { record: Division }) => (
  <RecordHistory targetType="division" targetId={id} />
);
