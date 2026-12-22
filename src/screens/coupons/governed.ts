import type { Answer } from "@/lib/api/shapes";

type Coupon = Answer<"getCoupon">["coupon"];

/** Whether a published promotion decides the code's rules, so its own are not read. */
export const governed = (coupon: Pick<Coupon, "rulebookPublishedVersionId"> | undefined) =>
  Boolean(coupon?.rulebookPublishedVersionId);
