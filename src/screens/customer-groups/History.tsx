"use client";
import { RecordHistory } from "../audit/RecordHistory";
import type { Group, PriceList } from "./groups";

export const GroupHistory = ({ record: { id } }: { record: Group }) => (
  <RecordHistory targetType="customer_group" targetId={id} />
);

export const PriceListHistory = ({ record }: { record: PriceList | undefined }) =>
  record ? <RecordHistory targetType="price_list" targetId={record.id} /> : null;
