import type { Answer } from "@/lib/api/shapes";
import type { Reading } from "@/lib/pages/binding";

type Preview = Answer<"previewCouponRulebook">["preview"];

/** The reasons this page has words for. The answer names one by its key and has no sentence. */
const KNOWN: ReadonlySet<string> = new Set([
  "min_subtotal",
  "min_items",
  "no_eligible_items",
  "not_active_yet",
  "expired",
  "usage_limit_reached",
  "usage_limit_reached_customer",
  "first_orders_only",
  "not_on_account",
  "members_only",
  "already_used",
  "wrong_currency",
  "wrong_customer_group",
  "wrong_destination",
  "destination_unknown",
  "not_in_audience",
  "signin_to_use",
]);

/** Why a cart is refused, or the key itself where a module has a reason of its own. */
export function whyNot({ reasonKey }: Pick<Preview, "reasonKey">, { words }: Reading): string {
  const reason = reasonKey?.replace(/^coupon\./, "") ?? "";
  return KNOWN.has(reason) ? words(`why.${reason}`) : words("why.other", { key: reasonKey ?? "–" });
}
