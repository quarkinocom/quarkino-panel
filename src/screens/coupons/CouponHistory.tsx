"use client";
import { RecordHistory } from "../audit/RecordHistory";

export const CouponHistory = ({ record: { id } }: { record: { id: string } }) => (
  <RecordHistory targetType="coupon" targetId={id} />
);
