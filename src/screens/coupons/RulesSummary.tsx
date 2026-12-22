"use client";
import { SkeletonText } from "@/components/ui/skeleton";
import type { Answer } from "@/lib/api/shapes";
import { ReadFailure } from "@/lib/pages/blocks";
import { Note } from "@/lib/pages/PageDialogs";
import { usePage } from "@/lib/pages/PageProvider";

import { governed } from "./governed";
import { placeOf, readRules } from "./rules";
import { KeptRules, useMoney, useRuleWords, useSaying } from "./rules-field";
import { usePickedNamesOf, usePickSources, useRuleTypes, useShopCurrency } from "./sources";
import { summaryOf } from "./summary";

type Coupon = Answer<"getCoupon">["coupon"];

/**
 * A code's rules on its own page, in one sentence. What a list it names cannot
 * be read for is counted rather than named.
 */
export function RulesSummary({ record }: { record: Coupon }) {
  const { t } = usePage();
  const { currency, loading } = useShopCurrency();
  const money = useMoney(currency);
  const described = useRuleTypes();
  const types = described.types ?? [];
  const words = useRuleWords();
  const model = readRules(record.rules);
  const names = usePickedNamesOf(usePickSources(), model.rows, types);
  const saying = useSaying(money, names, words);
  if (governed(record)) return <Note tone="warning">{t("words.rules.governed")}</Note>;
  if (described.error) return <ReadFailure error={described.error} onRetry={described.retry} />;
  if (loading || described.loading) return <SkeletonText lines={2} />;
  return (
    <div className="flex flex-col gap-3">
      <p className="text-theme-sm text-foreground leading-prose">
        {summaryOf(model, types, saying)}
      </p>
      <KeptRules
        rows={model.rows.filter((row) => placeOf(row, types) === "kept")}
        types={types}
        words={words}
      />
    </div>
  );
}
