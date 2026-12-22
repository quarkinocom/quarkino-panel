"use client";
import { SkeletonText } from "@/components/ui/skeleton";
import type { Answer } from "@/lib/api/shapes";
import { Note } from "@/lib/pages/PageDialogs";
import { usePage } from "@/lib/pages/PageProvider";

import { readRules } from "./rules";
import { KeptRules, useMoney, useSaying } from "./rules-field";
import { usePickedNamesOf, usePickSources, useShopCurrency } from "./sources";
import { summaryOf } from "./summary";

type Coupon = Answer<"getCoupon">["coupon"];

/** Whether a published promotion decides the code's rules, so its own are not read. */
export const governed = (coupon: Pick<Coupon, "rulebookPublishedVersionId"> | undefined) =>
  Boolean(coupon?.rulebookPublishedVersionId);

/**
 * A code's rules on its own page, in one sentence. What a list it names cannot
 * be read for is counted rather than named.
 */
export function RulesSummary({ record }: { record: Coupon }) {
  const { t } = usePage();
  const { currency, loading } = useShopCurrency();
  const money = useMoney(currency);
  const model = readRules(record.rules);
  const names = usePickedNamesOf(usePickSources(), model.conditions);
  const saying = useSaying(money, (condition) => {
    const all = condition.ids.map((id) => names[`${condition.what}:${id}`]);
    return all.every((name): name is string => typeof name === "string") ? all : null;
  });
  if (governed(record)) return <Note tone="warning">{t("words.rules.governed")}</Note>;
  if (loading) return <SkeletonText lines={2} />;
  return (
    <div className="flex flex-col gap-3">
      <p className="text-theme-sm text-foreground leading-prose">{summaryOf(model, saying)}</p>
      <KeptRules rules={model.kept} />
    </div>
  );
}
