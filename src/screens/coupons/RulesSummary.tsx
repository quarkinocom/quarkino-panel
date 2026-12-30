"use client";
import * as React from "react";

import { SkeletonText } from "@/components/ui/skeleton";
import type { Answer } from "@/lib/api/shapes";
import { ReadFailure } from "@/lib/pages/blocks";
import { Note } from "@/lib/pages/PageDialogs";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import { governed } from "./governed";
import { promotionOf } from "./promotion-of";
import { placeOf, readRules } from "./rules";
import { KeptRules, useMoney, useRuleWords, useSaying } from "./rules-field";
import { usePickedNamesOf, usePickSources, useRuleTypes, useShopCurrency } from "./sources";
import { summaryOf } from "./summary";

type Coupon = Answer<"getCoupon">["coupon"];

type Rulebook = Answer<"getCouponRulebook">["rulebook"];
type Rules = Coupon["rules"];

/**
 * The rules written with a code, in one sentence. What a list they name cannot be
 * read for is counted rather than named. Under a published promotion they decide
 * nothing, and it is said so above them.
 */
export function RulesSummary({ record }: { record: Coupon }) {
  const { t } = usePage();
  if (!governed(record)) return <RulesSentence rules={record.rules} />;
  return (
    <div className="flex flex-col gap-3">
      <Note tone="info">{t("words.rules.governed")}</Note>
      <RulesSentence rules={record.rules} sayNone />
    </div>
  );
}

/** What a code is judged by now: its promotion's published version, or its own rules. */
export function RulesInForce({ record }: { record: Coupon }) {
  const { offered, reading } = usePage();
  const source = React.useMemo(() => promotionOf(record.rulebookId), [record.rulebookId]);
  const decided = governed(record);
  const readable = decided && offered(source.operation);
  const { record: promotion, error, refetch } = useRecord(readable ? source : undefined);
  if (!decided) return <RulesSentence rules={record.rules} sayNone />;
  if (!readable) return <Note tone="info">{reading.words("rules.governed")}</Note>;
  if (error && !promotion) return <ReadFailure error={error} onRetry={() => void refetch()} />;
  if (!promotion?.publishedVersion) return <SkeletonText lines={2} />;
  const { rules, version } = promotion.publishedVersion;
  return (
    <div className="flex flex-col gap-2">
      <p className="text-theme-sm text-foreground-muted">
        {promotion.name} · {reading.words("rb-version", { version })}
      </p>
      <RulesSentence rules={rules} sayNone />
    </div>
  );
}

/** A promotion's draft rules, in the same sentence a code's are said in. */
export function DraftRules({ record }: { record: Rulebook }) {
  return <RulesSentence rules={record.draftRules} sayNone />;
}

/** The rules of the promotion's published version, which never change. */
export function PublishedRules({ record }: { record: Rulebook }) {
  const { reading } = usePage();
  const published = record.publishedVersion;
  if (!published) return <Note tone="info">{reading.words("rb-not-published")}</Note>;
  return <RulesSentence rules={published.rules} sayNone />;
}

/** Rules as one sentence, read with the rule types the server describes. */
function RulesSentence({ rules, sayNone }: { rules: Rules | undefined; sayNone?: boolean }) {
  const { reading } = usePage();
  const { currency, loading } = useShopCurrency();
  const money = useMoney(currency);
  const described = useRuleTypes();
  const types = described.types ?? [];
  const words = useRuleWords();
  const model = readRules(rules);
  const names = usePickedNamesOf(usePickSources(), model.rows, types);
  const saying = useSaying(money, names, words);
  if (described.error) return <ReadFailure error={described.error} onRetry={described.retry} />;
  if (loading || described.loading) return <SkeletonText lines={2} />;
  if (sayNone && model.rows.length === 0)
    return <p className="text-theme-sm text-foreground-muted">{reading.words("rb-no-rules")}</p>;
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
