"use client";
import { RecordHistory } from "../audit/RecordHistory";
import type { Detail } from "./clients";

/** What was done to the client, its keys included. */
export const ClientHistory = ({ record: { id } }: { record: Detail }) => (
  <RecordHistory targetType="service_client" targetId={id} />
);
